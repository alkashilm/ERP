import { Plugin } from "@html_editor/plugin";
import { getCSSVariableValue, getHtmlStyle } from "@html_editor/utils/formatting";
import { childNodeIndex, DIRECTIONS, nodeSize } from "@html_editor/utils/position";
import { withSequence } from "@html_editor/utils/resource";
import { _t } from "@web/core/l10n/translation";
import { mixCssColors } from "@web/core/utils/colors";
import { isStylable } from "@html_editor/utils/dom_info";
import { TextShadowSelector } from "./text_shadow_selector";
import { BuilderAction } from "@html_builder/core/builder_action";
import {
    ancestors,
    closestElement,
    findFurthest,
    selectElements,
} from "@html_editor/utils/dom_traversal";

export class TextShadowPlugin extends Plugin {
    static id = "textShadow";
    static dependencies = ["selection", "split", "history", "format"];
    /** @type {import("plugins").EditorResources} */
    resources = {
        builder_actions: {
            UpdateTextShadowAction,
        },
        toolbar_items: [
            withSequence(15, {
                id: "textShadow",
                groupId: "decoration",
                namespaces: ["expanded"],
                description: _t("Apply Text Shadow"),
                Component: TextShadowSelector,
                props: {
                    config: this.config.getAnimateTextConfig(), // TODO obtain a more neutral method name
                    getTextShadowOrCreateDefault: this.getTextShadowOrCreateDefault.bind(this),
                    isActive: this.isTextShadowActive.bind(this),
                    isDisabled: this.isTextShadowDisabled.bind(this),
                },
                isAvailable: (selection) => !selection.isCollapsed,
                isDisabled: (selection, nodes) =>
                    selection.isCollapsed || nodes.some((node) => !isStylable(node)),
            }),
        ],
        user_commands: [
            {
                id: "applyTextShadow",
                run: ({ color, mode }) => {
                    // this.applyColor(color, mode);
                    this.dependencies.history.addStep();
                },
                isAvailable: (selection) => !selection.isCollapsed,
            },
        ],
        has_format_predicates: (node) => {
            if (closestElement(node, "[data-text-shadow]")) {
                return true;
            }
        },
        is_node_splittable_predicates: (node) => {
            if (node.matches?.("[data-text-shadow]")) {
                return false;
            }
        },
        clean_for_save_processors: this.removeEmptyTextShadows.bind(this),
        on_remove_all_formats_handlers: (nodes) => {
            for (const node of nodes) {
                const formattedElement = closestElement(node, "[data-text-shadow]");
                if (formattedElement) {
                    delete formattedElement.dataset.textShadow;
                    UpdateTextShadowAction.applyConfiguredEffects(formattedElement);
                }
            }
        },
    };
    /**
     * Returns the element that is a text with a shadow that corresponds to the
     * current selection (if there is any)
     *
     * @returns {HTMLElement?}
     */
    getTextShadow() {
        const selection = this.dependencies.selection.getSelectionData().editableSelection;
        const ancestor = closestElement(selection.commonAncestorContainer, "[data-text-shadow]");
        if (ancestor) {
            const selectionText = selection.textContent().replace(/\s+/g, " ").trim();
            const ancestorText = ancestor.innerText.replace(/\s+/g, " ").trim();
            if (selection.isCollapsed || selectionText === ancestorText) {
                return ancestor;
            }
        }
    }
    /**
     * @return {HTMLElement?} The `commonAncestorContainer` after the split
     * (null if splits are prevented by an unsplittable node)
     */
    splitForTextShadow({ anchorNode, focusNode, commonAncestorContainer }) {
        let commonAncestor = commonAncestorContainer;
        for (let [node, forward] of [
            [anchorNode, true],
            [focusNode, false],
        ]) {
            let needToMeetCommonAncestor =
                node !== commonAncestor && node.parentNode !== commonAncestor;
            let needToMeetShadowedTextAncestor = !!closestElement(node, "[data-text-shadow]");
            let updatedCommonAncestor = needToMeetCommonAncestor ? undefined : commonAncestor;

            // Go up to the common ancestor of the selection, or to the
            // containing shadowed text (whichever is the furthest)
            while (needToMeetCommonAncestor || needToMeetShadowedTextAncestor) {
                if (
                    needToMeetShadowedTextAncestor &&
                    node.parentNode.matches("[data-text-shadow]")
                ) {
                    needToMeetShadowedTextAncestor = false;
                }
                const updatingCommonAncestor = commonAncestor === node.parentNode;
                const splitIndex = childNodeIndex(node);
                if (forward ? splitIndex > 0 : splitIndex < node.parentNode.childNodes.length - 1) {
                    // Split the node if needed, abort if unsplittable (unless it is shadowed text)
                    if (
                        this.dependencies.split.isUnsplittable(node.parentNode) &&
                        !node.parentNode.matches("[data-text-shadow]")
                    ) {
                        return;
                    }
                    node = this.dependencies.split.splitElement(
                        node.parentNode,
                        splitIndex + (forward ? 0 : 1)
                    )[forward ? 1 : 0];
                } else {
                    node = node.parentNode;
                }
                if (updatingCommonAncestor) {
                    updatedCommonAncestor = node.parentNode;
                }
                if (needToMeetCommonAncestor && node.parentNode === commonAncestor) {
                    needToMeetCommonAncestor = false;
                }
            }
            commonAncestor = updatedCommonAncestor || commonAncestor;
        }
        return commonAncestor;
    }
    /**
     * Create a span with the default text shadow effect, on the selection
     *
     * @returns {{element: HTMLElement, didRemoveOtherTextShadow: boolean}|{}}
     */
    createDefaultTextShadow() {
        /*
        We need to create 1 element with the content of the selection to set the
        text shadow. This element must be the only text shadow element for
        the selected text

        To be able to create 1 new element containing the selection, we need to
        split the elements that are descendants of the common ancestor and that
        contains one end of the selection.

        To remove any other overlapping shadow on text, we need to:
        - remove the shadow on the part of a splitted element that falls
          inside the selection
        - split ancestor shadowed text that fully contains the selection, to
          remove the shadow on the part containing the selection
        - remove text shadow inside of the created element

        If these splits would split an unsplittable node, we abort
        */
        const selection = this.dependencies.split.splitSelection();
        const commonAncestor = this.splitForTextShadow(selection);
        if (!commonAncestor) {
            return {};
        }
        const { startContainer, endContainer, direction } = selection;

        const range = new Range();
        range.setStartBefore(
            findFurthest(startContainer, commonAncestor, () => true) || startContainer
        );
        range.setEndAfter(findFurthest(endContainer, commonAncestor, () => true) || endContainer);
        const span = this.document.createElement("span");
        range.surroundContents(span);
        // Remove text shadow inside the span and containing the span (the ancestors have been split so it only contains the span)
        let didRemoveOtherTextShadow = false;
        for (const node of [
            ...span.querySelectorAll("[data-text-shadow]"),
            ...ancestors(span, this.editable).filter((n) => n.matches("[data-text-shadow]")),
        ]) {
            node.replaceWith(...node.childNodes);
            didRemoveOtherTextShadow = true;
        }
        const recycleFromElement =
            closestElement(span.previousSibling || span, "[data-text-shadow]") ||
            closestElement(span.nextSibling || span, "[data-text-shadow]");
        if (recycleFromElement) {
            // Start from neighbour's effects.
            span.dataset.textShadow = recycleFromElement.dataset.textShadow;
        } else {
            // Start from defaults.
            span.dataset.textShadow = JSON.stringify({
                mode: "large",
            });
        }
        UpdateTextShadowAction.applyConfiguredEffects(span);
        this.dependencies.selection.setSelection(
            direction === DIRECTIONS.RIGHT
                ? {
                      anchorNode: span,
                      anchorOffset: 0,
                      focusNode: span,
                      focusOffset: nodeSize(span),
                  }
                : {
                      anchorNode: span,
                      anchorOffset: nodeSize(span),
                      focusNode: span,
                      focusOffset: 0,
                  }
        );
        this.dependencies.history.addStep();

        return { element: span, didRemoveOtherTextShadow };
    }
    /**
     *
     * @returns {{element: HTMLElement, onReset: Function}|{}}
     */
    getTextShadowOrCreateDefault() {
        const resetTextShadow = (el) => {
            const cursors = this.dependencies.selection.preserveSelection();
            el.replaceWith(...el.childNodes);
            cursors.restore();
            this.dependencies.history.addStep();
        };

        const existingTextShadowEl = this.getTextShadow();
        if (existingTextShadowEl) {
            return { element: existingTextShadowEl, onReset: resetTextShadow };
        }
        const savePoint = this.dependencies.history.makeSavePoint();
        const { element: createdTextShadowEl, didRemoveOtherTextShadow } =
            this.createDefaultTextShadow();
        if (createdTextShadowEl) {
            return {
                element: createdTextShadowEl,
                onReset: didRemoveOtherTextShadow ? resetTextShadow : savePoint,
            };
        }
        savePoint();
        this.services.notification.add(
            _t(
                "Cannot apply this option on current text selection. Try clearing the format and try again."
            ),
            { type: "danger", sticky: true }
        );
        return {};
    }
    isTextShadowActive() {
        return !!this.getTextShadow();
    }
    isTextShadowDisabled() {
        return 2 <= this.dependencies.selection.getTargetedNodes().size;
    }
    removeEmptyTextShadows(root) {
        for (const el of selectElements(root, "[data-text-shadow='{}']")) {
            delete el.dataset.textShadow;
        }
    }
}

export class UpdateTextShadowAction extends BuilderAction {
    static id = "updateTextShadow";
    static defaults = {
        mode: "none",
        color: "rgba(0, 0, 0, 0.5)",
        offsetX: "5px",
        offsetY: "5px",
        blur: "3px",
        outline: "0px",
        outlineColor: "#808080",
        trailCount: "0",
        trailOffsetX: "10px",
        trailOffsetY: "10px",
        trailStartColor: "#2F80ED",
        trailEndColor: "#B2FFDA",
        rotate: "0deg",
        tiltX: "0deg",
        tiltY: "0deg",
        tiltPerspective: "1",
        skewX: "0deg",
        skewY: "0deg",
        moveX: "0%",
        moveY: "0%",
        scale: "100%",
    };

    getValue({ editingElement, params: { mainParam: variable } }) {
        const jsonText = editingElement.dataset.textShadow;
        if (jsonText) {
            const json = JSON.parse(jsonText);
            let value = json[variable] || UpdateTextShadowAction.defaults[variable];
            if (variable.toLowerCase().endsWith("color")) {
                value = UpdateTextShadowAction.getActualColor(value, this.document);
            }
            return value;
        }
    }
    isApplied({ editingElement, params: { mainParam: variable }, value }) {
        return this.getValue({ editingElement, params: { mainParam: variable } }) === value;
    }
    apply({ editingElement, params: { mainParam: variable }, value }) {
        if (variable === "loadPreset") {
            editingElement.dataset.textShadow = value;
            UpdateTextShadowAction.applyConfiguredEffects(editingElement);
            return;
        }
        const jsonText = editingElement.dataset.textShadow;
        let json = {};
        if (jsonText) {
            json = JSON.parse(jsonText);
        }
        if (value && value !== UpdateTextShadowAction.defaults[variable]) {
            json[variable] = value;
        } else {
            delete json[variable];
        }
        editingElement.dataset.textShadow = JSON.stringify(json);
        UpdateTextShadowAction.applyConfiguredEffects(editingElement);
    }
    static applyConfiguredEffects(element) {
        let json = {};
        if (element.dataset.textShadow) {
            json = JSON.parse(element.dataset.textShadow);
        }
        const values = Object.assign({}, UpdateTextShadowAction.defaults, json);
        const shadows = [];
        if (json.trailCount) {
            const trailCount = parseInt(values.trailCount);
            const startColor = UpdateTextShadowAction.getActualColor(
                values.trailStartColor,
                element.ownerDocument
            );
            const endColor = UpdateTextShadowAction.getActualColor(
                values.trailEndColor,
                element.ownerDocument
            );
            for (let trailIndex = 0; trailIndex < trailCount; trailIndex++) {
                const ratio = (trailIndex + 1) / trailCount;
                const color = mixCssColors(endColor, startColor, ratio);
                const dx = parseInt(values.trailOffsetX) * ratio + "px";
                const dy = parseInt(values.trailOffsetY) * ratio + "px";
                shadows.push(`${dx} ${dy} ${color}`);
            }
        }
        const classPerMode = {
            normal: "o_text_shadow",
            small: "o_text_shadow_sm",
            large: "o_text_shadow_lg",
        };
        element.classList.remove("o_text_shadow");
        element.classList.remove("o_text_shadow_sm");
        element.classList.remove("o_text_shadow_lg");
        switch (json.mode) {
            case "custom":
                shadows.push(`${values.offsetX} ${values.offsetY} ${values.blur} ${values.color}`);
                break;
            case "normal":
            case "small":
            case "large":
                element.classList.add(classPerMode[json.mode]);
                if (shadows.length) {
                    // Combine class-based shadow with other shadows.
                    element.style.removeProperty("text-shadow");
                    shadows.push(getComputedStyle(element).getPropertyValue("text-shadow"));
                }
                break;
        }
        if (shadows.length) {
            element.style.setProperty("text-shadow", shadows.join(", "));
        } else {
            element.style.removeProperty("text-shadow");
        }
        const transforms = [];
        if (json.rotate) {
            transforms.push(`rotate(${json.rotate})`);
        }
        if (json.skewX || json.skewY) {
            transforms.push(`skew(${values.skewX}, ${values.skewY})`);
        }
        if (json.tiltX || json.tiltY) {
            transforms.push(`perspective(${values.tiltPerspective}em)`);
            transforms.push(`rotateX(${values.tiltX})`);
            transforms.push(`rotateY(${values.tiltY})`);
        }
        if (json.moveX || json.moveY) {
            transforms.push(`translate(${values.moveX}, ${values.moveY})`);
        }
        if (json.scale) {
            transforms.push(`scale(${values.scale})`);
        }
        if (transforms.length) {
            element.style.setProperty("transform", transforms.join(" "));
            element.style.setProperty("display", "inline-block");
        } else {
            element.style.removeProperty("transform");
            element.style.removeProperty("display");
        }
        if (json.outline) {
            element.style.setProperty(
                "-webkit-text-stroke",
                `${values.outline} ${values.outlineColor}`
            );
            if (values.outline === "1px") {
                element.style.setProperty("paint-order", "stroke");
            } else {
                element.style.removeProperty("paint-order");
            }
        } else {
            element.style.removeProperty("-webkit-text-stroke");
            element.style.removeProperty("paint-order");
        }
    }
    static getActualColor(color, doc) {
        if (color.startsWith("var(--")) {
            return getCSSVariableValue(color.substring(6, color.length - 1), getHtmlStyle(doc));
        }
        return color;
    }
}

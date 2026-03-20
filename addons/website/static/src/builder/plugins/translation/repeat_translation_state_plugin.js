import { Plugin } from "@html_editor/plugin";
import { convertCSSColorToRgba } from "@web/core/utils/colors";
import { selectElements } from "@html_editor/utils/dom_traversal";
import { withSequence } from "@html_editor/utils/resource";

/**
 * @typedef {import("plugins").CSSSelector} require_repeat_translation_state_background_selectors
 * elements that may be inside a translation span and have a background-color
 * hiding the span's color showing the translation state
 */

export class RepeatTranslationStatePlugin extends Plugin {
    static id = "translateStateInButton";
    static dependencies = ["selection"];

    /** @type {import("plugins").WebsiteResources} */
    resources = {
        // lower sequence than the default to run before FeffPlugin's handler
        normalize_handlers: withSequence(5, (root) => {
            const cursors = this.dependencies.selection.preserveSelection();
            for (const el of root.querySelectorAll(".o_translation_state_inner_span")) {
                el.replaceWith(...el.childNodes);
            }
            for (const el of selectElements(
                root,
                `[data-oe-translation-state] :is(${this.getResource(
                    "require_repeat_translation_state_background_selectors"
                ).join(",")})`
            )) {
                const color = convertCSSColorToRgba(getComputedStyle(el).backgroundColor);
                if (color && color.opacity) {
                    const repeater = this.document.createElement("span");
                    repeater.classList.add("o_translation_state_inner_span");
                    repeater.replaceChildren(...el.childNodes);
                    el.replaceChildren(repeater);
                }
            }
            cursors.restore();
        }),
        clean_for_save_handlers: ({ root }) => {
            for (const el of selectElements(root, ".o_translation_state_inner_span")) {
                el.replaceWith(...el.childNodes);
            }
        },
    };
}

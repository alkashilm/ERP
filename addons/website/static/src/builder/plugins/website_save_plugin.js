import { escapeTextNodes } from "@html_builder/utils/escaping";
import { Plugin } from "@html_editor/plugin";
import { selectElements } from "@html_editor/utils/dom_traversal";
import { registry } from "@web/core/registry";

/**
 * @typedef { Object } WebsiteSaveShared
 * @property { WebsiteSavePlugin['saveView'] } saveView
 */

const ATTRS_TO_TRANSLATE = {
    img: ["src"],
    ".media_iframe_video": ["data-oe-expression"],
};

export class WebsiteSavePlugin extends Plugin {
    static id = "websiteSavePlugin";
    static shared = ["saveView"];

    /** @type {import("plugins").WebsiteResources} */
    resources = {
        on_will_save_element_handlers: this.saveView.bind(this),
    };

    setTranslateAttributes(rootEl) {
        for (const elType of Object.keys(ATTRS_TO_TRANSLATE)) {
            const attrs = ATTRS_TO_TRANSLATE[elType];
            const translateSelector = attrs.map((attr) => `${elType}[${attr}]`).join(", ");
            for (const el of selectElements(rootEl, translateSelector)) {
                for (const attr of attrs) {
                    el.setAttribute(`${attr}.translate`, el.getAttribute(attr));
                    el.removeAttribute(attr);
                }
            }
        }
    }

    /**
     * Saves one (dirty) element of the page.
     *
     * @param {HTMLElement} el - the element to save.
     */
    saveView(el, delayTranslations = true) {
        const viewID = Number(el.dataset["oeId"]);
        this.setTranslateAttributes(el);
        if (!viewID) {
            return;
        }

        let context = {};
        if (this.services.website) {
            const delay = delayTranslations ? { delay_translations: true } : {};
            context = {
                website_id: this.services.website.currentWebsite.id,
                lang: this.services.website.currentWebsite.metadata.lang,
                ...delay,
            };
        }

        escapeTextNodes(el);
        return this.services.orm.call(
            "ir.ui.view",
            "save",
            [viewID, el.outerHTML, (!el.dataset["oeExpression"] && el.dataset["oeXpath"]) || null],
            { context }
        );
    }
}

registry.category("website-plugins").add(WebsiteSavePlugin.id, WebsiteSavePlugin);
registry.category("translation-plugins").add(WebsiteSavePlugin.id, WebsiteSavePlugin);

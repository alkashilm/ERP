import { Plugin } from "@html_editor/plugin";
import { TABS } from "@html_editor/main/media/media_dialog/media_dialog";
import { registry } from "@web/core/registry";
import { PRODUCT_VARIANT_OPTION_SELECTOR } from "./product_variant_option";
import { BaseProductPageAction } from "./product_page_option_plugin";
import { BuilderAction } from "@html_builder/core/builder_action";

export class ProductVariantOptionPlugin extends Plugin {
    static id = "productVariantOptionPlugin";
    resources = {
        builder_actions: {
            ProductAddImageAction,
        },
        container_title: {
            selector: PRODUCT_VARIANT_OPTION_SELECTOR,
            getTitleExtraInfo: (el) => {
                const titleEl = el
                    .querySelector(".o_wsale_product_details_content_section_title")
                    ?.querySelector("h1");
                return titleEl ? titleEl.dataset.variantName : "";
            },
            editableOnly: false,
        },
        builder_options_render_context: {
            productVariantOptionSelector: PRODUCT_VARIANT_OPTION_SELECTOR,
        },
    };
}

export class ProductAddImageAction extends BaseProductPageAction {
    static id = "productAddImage";
    static dependencies = [...super.dependencies, "media"];
    setup() {
        super.setup();
        this.canTimeout = false;
    }
    async load({ editingElement: el }) {
        if (this.model === "product.template") {
            this.services.notification.add(
                'Pictures will be added to the main image. Use "Instant" attributes to set pictures on each variants',
                { type: "info" }
            );
        }
        return new Promise((resolve) => {
            const onClose = this.dependencies.media.openMediaDialog({
                addFieldImage: true,
                multiImages: true,
                visibleTabs: ["IMAGES", "VIDEOS"],
                node: el,
                save: async (imgEls, selectedMedia, activeTab) => {
                    if (selectedMedia.length) {
                        const type = activeTab === TABS["IMAGES"].id ? "image" : "video";
                        resolve({ imgEls, selectedMedia, type });
                    }
                },
            });
            onClose.then(resolve);
        });
    }
    async apply({ editingElement: el, loadResult }) {
        if (!loadResult) {
            return BuilderAction.cancelReload;
        }
        const { imgEls, selectedMedia, type } = loadResult;
        await this.extraMediaSave(el, type, selectedMedia, imgEls);
    }
}

registry.category("website-plugins").add(ProductVariantOptionPlugin.id, ProductVariantOptionPlugin);

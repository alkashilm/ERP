import { BaseOptionComponent } from "@html_builder/core/base_option_component";
import { onWillStart } from "@odoo/owl";
import { registry } from "@web/core/registry";

export class HeaderNavigationOption extends BaseOptionComponent {
    static id = "header_navigation_option";
    static template = "website.HeaderNavigationOption";
    static dependencies = ["customizeWebsite", "headerOption"];

    setup() {
        super.setup();

        this.headerTemplateIds = this.dependencies.headerOption
            .getHeaderTemplates()
            .map((template) => template.props.views[0]);
        this.currentActiveViews = {};
        onWillStart(async () => {
            this.currentActiveViews = await this.getCurrentActiveViews();
        });
    }

    hasSomeViews(views) {
        for (const view of views) {
            if (this.currentActiveViews[view]) {
                return true;
            }
        }
        return false;
    }
    async getCurrentActiveViews() {
        const actionParams = { views: this.headerTemplateIds };
        await this.dependencies.customizeWebsite.loadConfigKey(actionParams);
        const currentActiveViews = {};
        for (const key of this.headerTemplateIds) {
            const isActive = this.dependencies.customizeWebsite.getConfigKey(key);
            currentActiveViews[key] = isActive;
        }
        return currentActiveViews;
    }

    getAlignmentView(direction) {
        if (!direction || direction === "left") {
            return [];
        }
        // We find the active template, and make a corresponding alignment view
        return this.headerTemplateIds
            .filter((view) => this.currentActiveViews[view])
            .map(
                (template) =>
                    template +
                    (template === "website.template_header_hamburger" ? "_mobile" : "") +
                    `_align_${direction}`
            );
    }
}

registry.category("website-options").add(HeaderNavigationOption.id, HeaderNavigationOption);

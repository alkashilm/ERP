import { Img } from "@html_builder/core/img";
import { SnippetViewer } from "@html_builder/snippets/snippet_viewer";
import {
    Component,
    markup,
    onMounted,
    onPatched,
    onWillPatch,
    onWillUnmount,
    xml,
} from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";

class DeviceInvisibleIndicator extends Component {
    static template = xml`
        <Img src="this.props.src" style="'height: 1em'" attrs="{ fill: 'var(--body-color)' }"/>
    `;
    static components = { Img };
    static props = { src: String };
}

patch(SnippetViewer.prototype, {
    setup() {
        super.setup();

        if (this.props.snippetModel.snippetsName === "website.snippets") {
            this.websiteService = useService("website");
            this.innerWebsiteEditService =
                this.websiteService.websiteRootInstance?.bindService("website_edit");
            this.previousSearch = "";

            const updatePreview = () => {
                if (this.innerWebsiteEditService) {
                    this.innerWebsiteEditService.update(this.content.el, "preview");
                }
            };
            const stopPreview = () => {
                if (this.innerWebsiteEditService) {
                    this.innerWebsiteEditService.stop(this.content.el);
                }
            };
            onMounted(updatePreview);
            onPatched(updatePreview);

            onWillPatch(stopPreview);
            onWillUnmount(stopPreview);
        }
    },
    getPrefixIcons(snippetContent) {
        const icons = super.getPrefixIcons(snippetContent);
        if (snippetContent.matches(".o_snippet_desktop_invisible")) {
            icons.push({
                keyClass: "o_visibility_indicator_desktop_invisible",
                title: "Invisible on desktop",
                Component: DeviceInvisibleIndicator,
                props: { src: "/html_builder/static/img/options/desktop_invisible.svg" },
            });
        }
        if (snippetContent.matches(".o_snippet_mobile_invisible")) {
            icons.push({
                keyClass: "o_visibility_indicator_mobile_invisible",
                title: "Invisible on mobile",
                Component: DeviceInvisibleIndicator,
                props: { src: "/html_builder/static/img/options/mobile_invisible.svg" },
            });
        }
        if (snippetContent.matches(".o_conditional_hidden")) {
            icons.push({
                keyClass: "o_visibility_indicator_conditional",
                title: "Conditionally visible",
                content: markup`<span class="fa fa-eye-slash"/>`,
            });
        }
        return icons;
    },
});

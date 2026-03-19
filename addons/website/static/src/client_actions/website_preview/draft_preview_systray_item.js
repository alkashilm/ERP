import { useState } from "@web/owl2/utils";
import { CheckBox } from "@web/core/checkbox/checkbox";
import { Component } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";

export class DraftPreviewSystrayItem extends Component {
    static template = "website.DraftPreviewSystrayItem";
    static components = {
        CheckBox,
    };
    static props = {};
    setup() {
        this.websiteService = useService("website");
        this.ui = useService("ui");
        this.state = useState({ isDraftPreview: this.websiteService.isDraftPreview });
    }

    toggleDraftPreview() {
        const newDraftPreview = !this.state.isDraftPreview;
        this.state.isDraftPreview = newDraftPreview;
        this.websiteService.isDraftPreview = newDraftPreview;

        // Reload the iframe with or without the draft_preview query param so
        // the backend rendering pipeline picks up arch_draft (or arch) accordingly.
        const contentWindow = this.websiteService.contentWindow;
        if (!contentWindow) {
            return;
        }
        const { origin, pathname, search } = contentWindow.location;
        const url = new URL(pathname + search, origin);
        if (newDraftPreview) {
            url.searchParams.set("draft_preview", "1");
        } else {
            url.searchParams.delete("draft_preview");
        }
        contentWindow.location.href = url.pathname + url.search;
        this.ui.block();
        // TODO in this commit: unblock on iframe load
        setTimeout(this.ui.unblock, 1000);
    }
}

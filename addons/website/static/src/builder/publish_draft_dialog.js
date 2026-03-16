import { Component } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { CheckBox } from "@web/core/checkbox/checkbox";
import { Dialog } from "@web/core/dialog/dialog";
import { _t } from "@web/core/l10n/translation";
import { useState } from "@web/owl2/utils";

export const localStorageNoDraftDialogKey = "website_publish_draft_nodialog";

export class PublishDraftDialog extends Component {
    static components = { CheckBox, Dialog };
    static template = "website_builder.PublishDraftDialog";
    static props = {
        confirm: Function,
        discard: Function,
    };
    setup() {
        this.state = useState({ shouldShowAgain: true });
        this.title = _t("Confirmation");
    }

    toggleShouldShowAgain() {
        this.state.shouldShowAgain = !this.shouldShowAgain;
    }

    onPublishClick() {
        if (!this.shouldShowAgain) {
            browser.localStorage.setItem(localStorageNoDraftDialogKey, true);
        }
        this.props.confirm();
    }
    onDiscardClick() {
        this.props.discard();
        this.props.close();
    }
}

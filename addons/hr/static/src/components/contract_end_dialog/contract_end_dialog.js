import { Component, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { Dialog } from "@web/core/dialog/dialog";

export class ContractEndDialog extends Component {
    static template = "hr.ContractEndDialog";
    static components = { Dialog };
    static props = {
        close: Function,
        record: Object,
        dialogType: String, // "indefinite_to_fixed" or "fixed_term_change"
    };

    setup() {
        this.actionService = useService("action");
        this.orm = useService("orm");
        this.state = useState({
            isFixedTerm: false,
        });
    }

    get showFixedTermCheckbox() {
        return this.props.dialogType === "indefinite_to_fixed";
    }

    async onEndCollaboration() {
        const action = await this.orm.call(
            "hr.employee", 
            "action_new_departure", 
            [[this.props.record.resId]],
        );
        action.views = [[false, "form"]];
        action.context = {
            ...(action.context || {}),
            default_dismissal_date: this.props.record.data.contract_date_end,
        };
        
        this.props.close();
        await this.actionService.doAction(action, {
            onClose: async () => {
                await this.props.record.model.load();
            },
        });
    }

    async onSaveContract() {
        if (this.showFixedTermCheckbox) {
            await this.orm.write("hr.employee", [this.props.record.resId], {
                fixed_term: this.state.isFixedTerm,
            });
        }
        this.props.close();
    }

    onFixedTermChange(ev) {
        this.state.isFixedTerm = !!ev.target.checked;
    }
}

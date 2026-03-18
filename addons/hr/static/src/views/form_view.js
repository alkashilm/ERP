import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { formView } from "@web/views/form/form_view";
import { FormController } from "@web/views/form/form_controller";
import { FormRenderer } from "@web/views/form/form_renderer";
import { ContractEndDialog } from "@hr/components/contract_end_dialog/contract_end_dialog";

export class EmployeeFormController extends FormController {
    setup() {
        super.setup();
        this.dialogService = useService("dialog");
    }

    async onWillSaveRecord(record) {
        const contractDateStart = record.data.contract_date_start;
        const contractDateEnd = record.data.contract_date_end;
        const previousContractDateEnd = record._values?.contract_date_end;
        const hasDeparture = record.data.departure_id;

        if (!contractDateStart || !contractDateEnd || hasDeparture) {
            return true;
        }

        if (contractDateStart) {
            const today = new Date();
            const startDate = new Date(contractDateStart);
            if (startDate > today) {
                return true;
            }
        }

        const isIndefiniteToFixed = !previousContractDateEnd && contractDateEnd;
        const isFixedTermChange = previousContractDateEnd && contractDateEnd && previousContractDateEnd !== contractDateEnd;

        if (!isIndefiniteToFixed && !isFixedTermChange) {
            return true;
        }

        return new Promise((resolve) => {
            this.dialogService.add(ContractEndDialog, {
                record: record,
                dialogType: isIndefiniteToFixed ? "indefinite_to_fixed" : "fixed_term_change",
            }, {
                onClose: () => {
                    resolve(true);
                },
            });
        });
    }
}

export class EmployeeFormRenderer extends FormRenderer {}

registry.category("views").add("hr_employee_form", {
    ...formView,
    Controller: EmployeeFormController,
    Renderer: EmployeeFormRenderer,
});

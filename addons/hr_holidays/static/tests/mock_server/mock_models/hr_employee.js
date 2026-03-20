import { hrModels } from "@hr/../tests/hr_test_helpers";
import { fields } from "@web/../tests/web_test_helpers";

export class HrEmployee extends hrModels.HrEmployee {
    _name = "hr.employee";

    name = fields.Char();
    leave_date_to = fields.Date();
    user_id = fields.Many2one({ relation: "res.users" });
    company_id = fields.Many2one({ relation: "res.company" });

    _records = [
        {
            id: 100,
            name: "Richard",
            department_id: 11,
            company_id: 1,
        },
        {
            id: 200,
            name: "Jane",
            department_id: 11,
        },
    ];
}

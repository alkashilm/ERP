from odoo import fields, models


class HrEmployeePublic(models.Model):
    _inherit = 'hr.employee.public'

    deductible_overtime = fields.Float(related='employee_id.deductible_overtime', readonly=True)

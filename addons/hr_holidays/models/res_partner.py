# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import models, fields, api
from odoo.fields import Domain


class ResPartner(models.Model):
    _inherit = 'res.partner'

    leave_date_to = fields.Date(compute="_compute_leave_date_to")

    def _compute_leave_date_to(self):
        for partner in self:
            # in the rare case of multi-user partner, return the earliest
            # possible return date
            dates = partner.user_ids.mapped("leave_date_to")
            partner.leave_date_to = min(dates) if dates and all(dates) else False

    @api.model
    def _get_inactive_partners_ids(self):
        inactive_partner_ids = super()._get_inactive_partners_ids()
        inactive_user_ids = {p["user_id"] for p in inactive_partner_ids if p["user_id"]}
        employees = self.env["hr.employee"].search_fetch(
            Domain("user_id", "in", inactive_user_ids)
        )
        employees_by_user_id = {e.user_id.id: e for e in employees}
        return [
            p
            for p in inactive_partner_ids
            if p["user_id"] not in employees_by_user_id
            or not employees_by_user_id[p["user_id"]].is_absent
        ]

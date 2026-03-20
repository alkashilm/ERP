# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, models


class SaleOrder(models.Model):
    _inherit = 'sale.order'

    @api.model
    def default_get(self, fields):
        defaults = super().default_get(fields)
        opportunity_id = self.env.context.get('default_opportunity_id')
        if opportunity_id and self.env.user.has_group('project.group_project_user'):
            opportunity = self.env['crm.lead'].browse(opportunity_id)
            if opportunity.project_ids:
                defaults['project_id'] = max(opportunity.project_ids, key=lambda p: p.id).id
        return defaults

    @api.model_create_multi
    def create(self, vals_list):
        sale_orders = super().create(vals_list)
        if sale_orders and self.env.user.has_group('project.group_project_user'):
            highest_so = max(sale_orders, key=lambda so: so.id)
            for project in highest_so.opportunity_id.project_ids:
                if not project.sale_order_id:
                    project.sudo().reinvoiced_sale_order_id = highest_so.id
        return sale_orders

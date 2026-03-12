# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import fields, models


class PaymentToken(models.Model):
    _inherit = "payment.token"

    redsys_customer_id = fields.Char(string="Redsys Customer ID", readonly=True)

from odoo import api, fields, models

from odoo.addons.l10n_pk_edi.data.l10n_pk_edi_data import TRANSACTION_TYPE


class AccountMoveLine(models.Model):
    _inherit = "account.move.line"

    l10n_pk_edi_transaction_type = fields.Selection(
        selection=TRANSACTION_TYPE,
        string="Transaction Type",
        compute="_compute_l10n_pk_edi_transaction_type",
        store=True,
        required=True,
        readonly=False,
    )

    @api.depends("product_id.l10n_pk_edi_transaction_type")
    def _compute_l10n_pk_edi_transaction_type(self):
        for record in self:
            record.l10n_pk_edi_transaction_type = (
                record.product_id.l10n_pk_edi_transaction_type
            )

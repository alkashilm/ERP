from odoo import fields, models

from odoo.addons.l10n_pk_edi.data.l10n_pk_edi_data import TRANSACTION_TYPE


class ProductTemplate(models.Model):
    _inherit = "product.template"

    # -------------------------------------------------------------------------
    # Fields
    # -------------------------------------------------------------------------
    l10n_pk_edi_transaction_type = fields.Selection(
        selection=TRANSACTION_TYPE,
        string="Transaction Type",
        default="75",
        required=True,
    )
    l10n_pk_edi_uom_code = fields.Selection(related="uom_id.l10n_pk_edi_uom_code")

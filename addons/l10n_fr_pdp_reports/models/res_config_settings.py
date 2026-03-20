from odoo import _, fields, models
from odoo.exceptions import ValidationError

from odoo.addons.l10n_fr_pdp.tools.demo_utils import handle_demo


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    l10n_fr_pdp_reports_enabled = fields.Boolean(
        related='company_id.l10n_fr_pdp_reports_enabled',
        string="Enable PDP E-reporting",
        help="Activate Flux 10 e-reporting generation for this company.",
        readonly=False,
    )

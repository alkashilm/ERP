import base64

from cryptography import x509

from odoo import _, api, fields, models
from odoo.exceptions import UserError


class Certificate(models.Model):
    _inherit = 'certificate.certificate'

    scope = fields.Selection(
        selection_add=[
            ('facturae', 'Facturae')
        ],
    )

    def _l10n_es_edi_facturae_get_issuer(self):
        self.ensure_one()

        cert = x509.load_pem_x509_certificate(base64.b64decode(self.pem_certificate))
        issuer_key_priority = {
            'CN': 0,
            'OU': 1,
            'O': 2,
            'C': 3,
        }
        items = [rdn.rfc4514_string() for rdn in cert.issuer.rdns]
        sorted_items = sorted(items, key=lambda item_string: issuer_key_priority.get(item_string.split('=', 1)[0], 99))
        return ", ".join(sorted_items)

    @api.depends('content', 'pkcs12_password')
    def _compute_pem_certificate(self):
        super()._compute_pem_certificate()
        for certificate in self:
            """
            Don't show the error message when the user hasn't entered the
            password yet: they may have just uploaded the PKCS12 file and
            still need to type the password.  The constraint below will
            prevent saving without a successfully loaded certificate.
            """
            if self.company_id.country_code == 'ES' and (certificate.loading_error and not certificate.pkcs12_password):
                certificate.loading_error = ""

    @api.constrains('content', 'pem_certificate')
    def _constrains_certificate_loaded(self):
        for certificate in self:
            if self.company_id.country_code == 'ES' and (certificate.content and not certificate.pem_certificate):
                raise UserError(
                    certificate.loading_error
                    or _(
                        "This certificate could not be loaded. Please provide the certificate password.")
                )

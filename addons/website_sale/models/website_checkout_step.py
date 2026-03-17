# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import api, fields, models
from odoo.fields import Domain
from odoo.http import request

from odoo.addons.website_sale import const


class WebsiteCheckoutStep(models.Model):
    _name = "website.checkout.step"
    _description = "Website Checkout Step"
    _inherit = ["website.published.multi.mixin"]

    name = fields.Char(required=True, translate=True)
    sequence = fields.Integer()
    step_href = fields.Char(string="Href", required=True)
    main_button_label = fields.Char(translate=True)
    back_button_label = fields.Char(translate=True)
    website_id = fields.Many2one("website", ondelete="cascade")
    # TODO LIPI: find out where the breadcrumb steps are fetched
    # TODO LIPI: default to True? less "safe"?
    show_in_breadcrumb = fields.Boolean()

    def _get_next_checkout_step(self, allowed_steps_domain):
        """Get the next step in the checkout flow based on the sequence."""
        next_step_domain = Domain.AND([allowed_steps_domain, [("sequence", ">", self.sequence)]])
        return self.search(next_step_domain, order="sequence", limit=1)

    def _get_previous_checkout_step(self, allowed_steps_domain):
        """Get the previous step in the checkout flow based on the sequence."""
        return self._get_previous_checkout_steps(allowed_steps_domain, limit=1)

    def _get_previous_checkout_steps(self, allowed_steps_domain, limit=None):
        """Get the previous steps in the checkout flow based on the sequence."""
        previous_step_domain = Domain.AND([
            allowed_steps_domain,
            [("sequence", "<", self.sequence)],
        ])
        return self.search(previous_step_domain, order="sequence DESC", limit=limit)

    @api.model
    def _validate_checkout_progress(self, step_href, order_sudo, /, **kwargs):
        """Validate all checkout steps that precede the current one.

        :param str step_href: Href of the current checkout step.
        :param sale.order order_sudo: The current cart, sudoed.
        :param dict kwargs: Extra arguments forwarded to `_validate_completion`.
        :return: the incomplete or invalid step href if any; otherwise, None.
        :rtype: str | None
        """
        website = kwargs.get("website") or self.env["website"].get_current_website()
        kwargs.setdefault("website", website)

        current_step = website._get_checkout_step(step_href)
        previous_steps = current_step._get_previous_checkout_steps(
            website._get_allowed_steps_domain()
        )

        for previous_step in previous_steps.sorted("sequence"):
            if redirect := previous_step._validate_completion(order_sudo, **kwargs):
                return redirect

    def _validate_completion(self, order_sudo, /, **kwargs):
        """Perform necessary checks after the given checkout step and redirect to the page where
        actions are still required.

        This method is intended to be overridden by other modules if further validation is needed
        after specific steps.

        :param dict kwargs: Additional arguments forwarded to all validation methods.
        :return: None if the given step is valid; otherwise, a redirection to the appropriate page.
        :rtype: None | str
        """
        self.ensure_one()
        match self.step_href:
            case "/shop/cart":
                return self._check_shop_cart_completion(order_sudo, **kwargs)
            case "/shop/address":
                return self._check_shop_address_completion(order_sudo, **kwargs)
            case "/shop/checkout":
                return self._check_shop_checkout_completion(order_sudo, **kwargs)

        return None

    def _check_shop_cart_completion(self, order_sudo, /, website=None, **_kwargs):
        """Check whether the `/shop/cart` step is valid, and redirect to the appropriate page
        otherwise.

        # NOTE VFE: should I keep this description? the code speaks for itself. There is a lot of
        chance that the code will change and not the description...

        The `/shop/cart` step is only valid if:

        - the cart exists and is in the draft state;
        - either the user is logged in, or public orders are allowed;
        - the cart is ready for checkout (see also `sale.order._is_cart_ready_for_checkout`);
        - the cart's addresses are complete and valid.

        :param sale.order order_sudo: The cart to check.
        :return: None if the step is valid; otherwise, a redirection to the appropriate page.
        :rtype: None | http.Response
        """
        # Check that the cart exists and is in the draft state.
        if not order_sudo or order_sudo.state != "draft":
            request.session["sale_order_id"] = None
            # NOTE VFE: where is sale_transaction_id ever store or used?
            request.session["sale_transaction_id"] = None
            return const.SHOP_PATH

        # Check that public orders are allowed.
        if self.env.user._is_public() and website and website.account_on_checkout == "mandatory":
            return "/web/login?redirect=/shop/checkout"

        if not order_sudo._is_cart_ready_for_checkout():  # TODO: rename to _check_cart_completion?
            return "/shop/cart"

    def _check_shop_address_completion(self, order_sudo, /, **_kwargs):
        """Check whether the `/shop/address` step is valid, and redirect to the appropriate page
        otherwise.

        # NOTE VFE: code/doc missmatch accross time. do we remove

        The addresses are considered complete and valid if:

        - at least one address has been added;
        - the delivery address is complete;
        - the billing address is complete.

        :param sale.order order_sudo: The cart whose addresses are to be checked.
        :return: None if the step is valid; otherwise, a redirection to the appropriate page.
        :rtype: None | http.Response
        """
        # Check that an address has been added.
        if order_sudo._is_anonymous_cart():
            return "/shop/address"

        # Check that the delivery address is complete.
        delivery_partner_sudo = order_sudo.partner_shipping_id
        if (
            # NOTE VFE: should this condition be in _needs_address or something? say we split
            # _needs_customer_address into _needs_billing_address and _needs_delivery_address
            order_sudo._has_deliverable_products()
            and delivery_partner_sudo._can_be_edited_by_current_customer(order_sudo=order_sudo)
            and not delivery_partner_sudo._check_delivery_address(order_sudo=order_sudo)
        ):
            order_sudo._add_warning_alert(
                self.env._(
                    "Your delivery address appears to be incomplete or invalid."
                    " Please ensure all required fields are correctly filled and try again."
                )
            )
            return f"/shop/address?partner_id={delivery_partner_sudo.id}&address_type=delivery"

        # Check that the billing address is complete.
        invoice_partner_sudo = order_sudo.partner_invoice_id
        if invoice_partner_sudo._can_be_edited_by_current_customer(
            order_sudo=order_sudo
        ) and not invoice_partner_sudo._check_billing_address(order_sudo=order_sudo):
            order_sudo._add_warning_alert(
                self.env._(
                    "Your billing address appears to be incomplete or invalid."
                    " Please ensure all required fields are correctly filled and try again."
                )
            )
            return f"/shop/address?partner_id={invoice_partner_sudo.id}&address_type=billing"

    def _check_shop_checkout_completion(self, order_sudo, /, **kwargs):
        """Check whether the `/shop/checkout` step is valid, and redirect to the appropriate page
        otherwise.

        # NOTE VFE: code/doc missmatch accross time. do we remove?

        The `/shop/checkout` step is only valid if the cart is ready for payment. See also
        `sale.order._is_cart_ready_for_payment`.

        :param sale.order order_sudo: The cart to check.
        :return: None if the step is valid; otherwise, a redirection to the appropriate page.
        :rtype: None | http.Response
        """
        # TODO LIPI: rename to _check/_validate every where?
        if not order_sudo._is_cart_ready_for_payment():
            return "/shop/checkout"

        # Ensure prices are correct before /shop/payment
        if order_sudo._update_cart_taxes_and_prices() and kwargs.get("block_on_price_change"):
            return "/shop/payment"

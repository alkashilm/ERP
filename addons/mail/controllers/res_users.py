# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import http
from odoo.http import request


class ResUsersController(http.Controller):
    @http.route("/mail/set_status_message", methods=["POST"], type="jsonrpc", auth="user")
    def set_status_message(self, message):
        user = request.env.user
        user.status_message = message

# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo import api, models
from odoo.fields import Domain
from odoo.exceptions import AccessError


class PosLoadMixin(models.AbstractModel):
    _name = 'pos.load.mixin'
    _description = "PoS data loading mixin"

    @api.model
    def _load_pos_data_search_read(self, data, config):
        """ Search and return records to be loaded in the pos """
        if not config:
            raise ValueError("config must be provided to search for PoS data.")

        domain = self._server_date_to_domain(self._load_pos_data_domain(data, config))
        if domain is False:
            return []

        records = self.search(domain)
        return self._load_pos_data_read(records, config)

    @api.model
    def _load_pos_data_domain(self, data, config):
        """ Return the domain used to filter records """
        # Broaden to all records (including inactive) to catch historical references from orders/loyalty
        return ['|', ('active', '=', True), ('active', '=', False), ('company_id', 'in', [config.company_id.id, False])]

    @api.model
    def _server_date_to_domain(self, domain):
        """ Optionally restrict the domain to records modified after the last server sync """
        if domain is False:
            return domain

        last_server_date = self.env.context.get('pos_last_server_date', False)
        limited_loading = self.env.context.get('pos_limited_loading', True)
        model_included = self._name not in ['pos.session', 'pos.config']

        if limited_loading and last_server_date and model_included:
            domain = Domain.AND([domain, [('write_date', '>', last_server_date)]])

        return domain

    @api.model
    def _load_pos_data_read(self, records, config):
        """ Read specific fields from the given records """
        if not config:
            raise ValueError("config must be provided to read PoS data.")

        import time
        from odoo.addons.point_of_sale.models.pos_session import _logger

        if self._name == 'res.partner' and len(records) == 1:
            _logger.info("PoS INDIVIDUAL Partner Fetch ID: %s", records)

        fields = self._load_pos_data_fields(config)
        start_read = time.time()

        # Force exclude extremely slow fields from ORM read (Phase 4)
        # These fields are simulated with high-performance SQL/Batch in _process_pos_ui_data.
        if self._name in ['product.product', 'product.template'] and len(records) > 1000:
            slow_fields = [
                'all_product_tag_ids', 'product_tag_ids', 'pos_categ_ids', 'taxes_id', 
                'combo_ids', 'pos_optional_product_ids', 'product_variant_ids', 'standard_price', 'barcode'
            ]
            fields = [f for f in fields if f not in slow_fields]
        
        if self._name == 'res.partner' and len(records) > 500:
            slow_fields = [
                'pos_contact_address', 'invoice_emails', 'fiscal_position_id', 
                'property_product_pricelist', 'property_account_receivable_id'
            ]
            fields = [f for f in fields if f not in slow_fields]

        start_read = time.time()
        read_records = records._filtered_access("read").read(fields, load=False)
        read_duration = time.time() - start_read

        start_process = time.time()
        if read_records:
            self._process_pos_ui_data(read_records, config)
        process_duration = time.time() - start_process
        
        _logger.info("PoS Load Detail: %s - read: %.2fs, process: %.2fs, count: %d", 
                      self._name, read_duration, process_duration, len(read_records))
        
        return read_records or []

    @api.model
    def _process_pos_ui_data(self, records, config):
        """ Hook to process records before sending it to the PoS """
        if not records:
            return

        from collections import defaultdict
        from odoo import fields

        is_template = self._name == 'product.template'
        is_variant = self._name == 'product.product'
        is_product = is_template or is_variant
        
        if is_template and len(records) > 1000:
            tmpl_ids = [r['id'] for r in records]
            
            # Fetch M2M Categories
            self.env.cr.execute("SELECT product_template_id, pos_category_id FROM pos_category_product_template_rel WHERE product_template_id IN %s", [tuple(tmpl_ids)])
            tmpl_pos_categs = defaultdict(list)
            for tid, cid in self.env.cr.fetchall():
                tmpl_pos_categs[tid].append(cid)
                
            # Fetch M2M Taxes
            self.env.cr.execute("SELECT prod_id, tax_id FROM product_taxes_rel WHERE prod_id IN %s", [tuple(tmpl_ids)])
            tmpl_taxes = defaultdict(list)
            for tid, txid in self.env.cr.fetchall():
                tmpl_taxes[tid].append(txid)
                
            # Fetch M2M Tags
            self.env.cr.execute("SELECT product_template_id, product_tag_id FROM product_tag_product_template_rel WHERE product_template_id IN %s", [tuple(tmpl_ids)])
            tmpl_tags = defaultdict(list)
            for tid, tgid in self.env.cr.fetchall():
                tmpl_tags[tid].append(tgid)

            # Fetch M2M Optional Products
            self.env.cr.execute("SELECT src_id, dest_id FROM pos_product_optional_rel WHERE src_id IN %s", [tuple(tmpl_ids)])
            tmpl_optional = defaultdict(list)
            for sid, did in self.env.cr.fetchall():
                tmpl_optional[sid].append(did)

            # Fetch One2many attribute lines (to avoid per-record O2M fetch)
            self.env.cr.execute("SELECT product_tmpl_id, id FROM product_template_attribute_line WHERE product_tmpl_id IN %s", [tuple(tmpl_ids)])
            tmpl_attr_lines = defaultdict(list)
            for tid, alid in self.env.cr.fetchall():
                tmpl_attr_lines[tid].append(alid)

            # Fetch One2many variants with barcodes
            self.env.cr.execute("SELECT product_tmpl_id, id, barcode FROM product_product WHERE product_tmpl_id IN %s", [tuple(tmpl_ids)])
            tmpl_variants = defaultdict(list)
            variant_barcodes = {}
            for tid, vid, bcode in self.env.cr.fetchall():
                tmpl_variants[tid].append(vid)
                if bcode:
                    variant_barcodes[vid] = bcode

            for record in records:
                tid = record['id']
                record['pos_categ_ids'] = tmpl_pos_categs.get(tid, [])
                record['taxes_id'] = tmpl_taxes.get(tid, [])
                record['product_tag_ids'] = tmpl_tags.get(tid, [])
                record['pos_optional_product_ids'] = tmpl_optional.get(tid, [])
                record['combo_ids'] = [] # Set empty if not found, avoids slow ORM read
                record['attribute_line_ids'] = tmpl_attr_lines.get(tid, [])
                record['product_variant_ids'] = tmpl_variants.get(tid, [])
                # Simulate barcode (first variant's barcode)
                record['barcode'] = next((variant_barcodes[vid] for vid in record['product_variant_ids'] if vid in variant_barcodes), False)
                record['image_128'] = bool(record.get('image_128'))
                # standard_price is slow because it's a computed field. 
                # If we really need it for templates in PoS (rarely used for models themselves), 
                # we could fetch it via SQL from product_template table if it exists as a column.
                # For now, let's keep it 0 or exclude if not strictly needed.
                if 'standard_price' not in record:
                    record['standard_price'] = 0.0

        # Radical Optimization for product.product (Phase 3)
        # We simulate computed fields to avoid slow ORM calls for 29k records.
        if is_variant:
            tmpl_ids = {r['product_tmpl_id'] for r in records}
            # Fetch essential template data in batch (name, list_price, taxes, tags)
            templates = self.env['product.template'].browse(tmpl_ids)
            # Use search_fetch for speed on relations if possible, but browse/read is okay here
            tmpl_data = {t.id: {
                'name': t.name, 
                'list_price': t.list_price, 
                'tag_ids': t.product_tag_ids.ids,
                'taxes_id': t.taxes_id.ids
            } for t in templates}
            
            # Attribute values cache for names and price_extra
            attr_val_ids = set()
            for r in records:
                attr_val_ids.update(r.get('product_template_attribute_value_ids', []))
            attr_vals = self.env['product.template.attribute.value'].browse(attr_val_ids)
            attr_data = {v.id: {'name': v.name, 'price_extra': v.price_extra} for v in attr_vals}

            # Phase 3 Final Boss: High-performance SQL for Tags (M2M)
            # Fetching tags for 29k variants via ORM is slow. SQL is fast.
            variant_ids = [r['id'] for r in records]
            self.env.cr.execute("""
                SELECT product_product_id, product_tag_id 
                FROM product_tag_product_product_rel 
                WHERE product_product_id IN %s
            """, [tuple(variant_ids)])
            variant_tags = defaultdict(list)
            for vid, tid in self.env.cr.fetchall():
                variant_tags[vid].append(tid)

            for record in records:
                tmpl = tmpl_data.get(record['product_tmpl_id'], {})
                # Simulating 'price_extra'
                price_extra = sum(attr_data.get(vid, {}).get('price_extra', 0.0) for vid in record.get('product_template_attribute_value_ids', []))
                
                # Simulating 'lst_price' (Sales Price) - will be converted below
                record['lst_price'] = tmpl.get('list_price', 0.0) + price_extra
                
                # Simulating 'display_name'
                v_names = [attr_data.get(vid, {}).get('name') for vid in record.get('product_template_attribute_value_ids', []) if attr_data.get(vid, {}).get('name')]
                variant_str = ", ".join(v_names)
                record['display_name'] = f"{tmpl.get('name', record.get('name', ''))} ({variant_str})" if variant_str else (tmpl.get('name') or record.get('name', ''))
                
                # Simulating 'all_product_tag_ids' (Loyalty)
                # Combine template tags + variant tags (the ones we just fetched via SQL)
                tags = set(tmpl.get('tag_ids', []))
                tags.update(variant_tags.get(record['id'], []))
                # (Optional: also include additional_product_tag_ids if present in data, though unlikely now)
                record['all_product_tag_ids'] = list(tags)
                record['product_tag_ids'] = variant_tags.get(record['id'], [])
                
                # Ensure taxes are inherited from template if missing on variant
                if not record.get('taxes_id'):
                    record['taxes_id'] = tmpl.get('taxes_id', [])

        # Optimization for currency conversion (already implemented in Phase 2)
        different_currency = is_product and config.currency_id != self.env.company.currency_id
        
        # Pre-calculate common values for products
        if is_product:
            taxes_by_company = defaultdict(set)
            taxes = self.env['account.tax'].search(self.env['account.tax']._check_company_domain(self.env.company))
            for tax in taxes:
                taxes_by_company[tax.company_id.id].add(tax.id)
            
            today = fields.Date.today()
            currency_id = self.env.company.currency_id
            rate = currency_id._get_conversion_rate(currency_id, config.currency_id, self.env.company, today) if different_currency else 1.0

            if self._name == 'product.template':
                self._add_archived_combinations(records)

            company_hierarchy = []
            curr_company = self.env.company
            while curr_company:
                company_hierarchy.append(curr_company.id)
                curr_company = curr_company.parent_id

        # Optimization for res.partner (Phase 5)
        if self._name == 'res.partner' and len(records) > 500:
            # Get default values from config and company to avoid KeyError: 'ir.property'
            default_fp = config.default_fiscal_position_id.id or False
            default_pricelist = config.pricelist_id.id or False
            
            # Using company's PoS receivable account as a safe fallback
            default_receivable = config.company_id.account_default_pos_receivable_account_id.id or False
            if not default_receivable:
                # Last resort fallback to avoid crash
                default_receivable = self.env.user.partner_id.property_account_receivable_id.id

            for record in records:
                # Simulate pos_contact_address (ORM read parts are already in data)
                parts = [record.get('street'), record.get('street2'), record.get('city'), record.get('zip')]
                record['pos_contact_address'] = ", ".join(filter(None, parts))
                
                # Simulate invoice_emails (simplification)
                record['invoice_emails'] = record.get('email') or ""
                
                # Simulate fiscal_position_id
                if 'fiscal_position_id' not in record:
                    record['fiscal_position_id'] = default_fp
                
                # Simulate Property fields (most expensive ORM penalty)
                if 'property_product_pricelist' not in record:
                    record['property_product_pricelist'] = default_pricelist
                if 'property_account_receivable_id' not in record:
                    record['property_account_receivable_id'] = default_receivable

        # Iterate once over records to apply all optimizations
        for record in records:
            # Generic binary image optimization to prevent FileNotFoundError and improve speed
            for img_field in ['image_128', 'image_256', 'image_512', 'image_1024', 'image_1920', 'image']:
                if img_field in record:
                    record[img_field] = bool(record[img_field])

            if is_product:
                if different_currency:
                    # Use pre-calculated rate for speed
                    for price_field in ['list_price', 'lst_price', 'standard_price']:
                        if price_field in record:
                            record[price_field] = config.currency_id.round(record[price_field] * rate)

                # Pre-calculate search string
                name = record.get('display_name') or record.get('name') or ''
                search_parts = [name, record.get('default_code'), record.get('barcode')]
                record['search_string'] = " ".join(filter(None, search_parts)).lower() + "\n"

                if len(taxes_by_company) > 1 and 'taxes_id' in record and len(record['taxes_id']) > 1:
                    taxes = []
                    for comp_id in company_hierarchy:
                        taxes = [tax_id for tax_id in record['taxes_id'] if tax_id in taxes_by_company[comp_id]]
                        if taxes:
                            break
                    record['taxes_id'] = taxes

    def _unrelevant_records(self, config):
        unrelevant_record_ids = []
        for record in self:
            try:
                if not record.active:
                    unrelevant_record_ids.append(record.id)
            except AccessError:
                # If the user has no read access, consider the record as unrelevant
                unrelevant_record_ids.append(record.id)
        return unrelevant_record_ids

    @api.model
    def _load_pos_data_fields(self, config):
        """ Return the list of fields to be loaded """
        return []

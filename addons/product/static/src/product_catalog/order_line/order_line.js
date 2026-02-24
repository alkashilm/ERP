import { Component } from "@odoo/owl";
import { formatFloat, formatMonetary } from "@web/views/fields/formatters";

export class ProductCatalogOrderLine extends Component {
    static template = "product.ProductCatalogOrderLine";
    static props = {
        isSample: { type: Boolean, optional: true },
        productId: Number,
        quantity: Number,
        price: Number,
        productType: String,
        uomDisplayName: String,
        uomId: { type: Number, optional: true },
        availableUoms: { type: Array, optional: true },
        uomFactor: { type: Number, optional: true },
        code: { type: String, optional: true },
        readOnly: { type: Boolean, optional: true },
        warning: { type: String, optional: true },
    };

    /**
     * Focus input text when clicked
     * @param {Event} ev
     */
    _onFocus(ev) {
        ev.target.select();
    }

    //--------------------------------------------------------------------------
    // Private
    //--------------------------------------------------------------------------

    isInOrder() {
        return this.props.quantity !== 0;
    }

    get disableRemove() {
        return false;
    }

    get disabledButtonTooltip() {
        return "";
    }

    get price() {
        const { currencyId, digits } = this.env;
        return formatMonetary(this.props.price, { currencyId, digits });
    }

    get quantity() {
        const digits = [false, this.env.precision];
        const options = { digits, decimalPoint: ".", thousandsSep: "" };
        return parseFloat(formatFloat(this.props.quantity, options));
    }

    get hasMultipleUoms() {
        return this.props.availableUoms && this.props.availableUoms.length > 1;
    }

    get uomSelectStyle() {
        const name = this.props.uomDisplayName || '';
        // Measure actual text width to avoid proportional font inaccuracies with ch units.
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.font = '0.875rem system-ui, -apple-system, sans-serif';
        const textWidth = Math.ceil(ctx.measureText(name).width);
        // 0.75rem left padding + 1.5rem right padding (arrow indicator + spacing)
        return `width: calc(${textWidth}px + 2.25rem);`;
    }

    onUomChange(ev) {
        this.env.setUom(parseInt(ev.target.value));
    }

    get showPrice() {
        return true;
    }
}

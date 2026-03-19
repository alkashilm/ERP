import { LayoutCell, LayoutRow } from "./layout_models";

export class HybridFluidRow extends LayoutRow {
    static template = "mail.HybridFluidRow";
    constructor({ textAlign = "center" } = {}) {
        super();
        this.setAttributes({
            classes: "o-ci-hybrid-fluid-row",
            styles: {
                "text-align": textAlign,
                "font-size": 0,
            },
        });
    }
}

export class HybridFluidCell extends LayoutCell {
    static template = "mail.HybridFluidCell";
    constructor(
        childNodes,
        { maxWidth = "100%", verticalAlign = "top" } = {},
        { fontSize, textAlign } = {}
    ) {
        super(childNodes);
        this.setAttributes({
            classes: "o-ci-hybrid-fluid-cell",
            styles: {
                display: "inline-block",
                "max-width": maxWidth,
                "vertical-align": verticalAlign,
                width: "100%",
            },
        });
        this.setAttributes(
            {
                styles: {
                    "font-size": fontSize,
                    "text-align": textAlign,
                },
            },
            "styleContext"
        );
    }
}

export class HybridFluidEmptyCell extends HybridFluidCell {
    constructor() {
        super(...arguments);
        this.setAttributes({
            styles: {
                height: 0,
            },
        });
    }
}

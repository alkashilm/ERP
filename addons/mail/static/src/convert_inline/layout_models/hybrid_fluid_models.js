import { LayoutCell, LayoutRow, LayoutTable } from "./layout_models";

/**
 * Normal table?
 * contains list of rows
 * contains dimension and position properties (to investigate)
 */
export class HybridFluidTable extends LayoutTable {
    static template = "mail.HybridFluidTable";
}

/**
 * Row using `inline-block` strategy
 * contains list of cells
 * contains dimension and position properties (to investigate)
 */
export class HybridFluidResponsiveRow extends LayoutRow {
    static template = "mail.HybridFluidResponsiveRow";

    constructor() {
        super();
        Object.assign(this.refToStyles.get("div"), {
            display: "inline-block",
        });
    }
}

/**
 * Normal row
 * contains list of cells
 * contains dimension and position properties (to investigate)
 */
export class HybridFluidRow extends LayoutRow {
    static template = "mail.HybridFluidRow";
}

/**
 * Artificial cell with no content, with explicit height set to 0 destined
 * to be inside a @see HybridFluidResponsiveRow (simulate spacing/offset)
 * contains dimension and position properties (to investigate)
 */
export class HybridFluidEmptyCell extends LayoutCell {
    static template = "mail.HybridFluidEmptyCell";
}

/**
 * Cell with specific dimensions destined to be inside a @see HybridFluidResponsiveRow
 * max-width px, width %
 * contains dimension and position properties (to investigate)
 */
export class HybridFluidResponsiveCell extends LayoutCell {
    static template = "mail.HybridFluidResponsiveCell";
}

/**
 * Cell with specific dimensions destined to be inside a @see HybridFluidResponsiveRow
 * width px, max-width 100% (prevent overflow, but tries to keep the px width as
 * much as possible
 */
export class HybridFluidStaticCell extends LayoutCell {
    static template = "mail.HybridFluidStaticCell";
}

/**
 * Cell with no width specification, fill/share remaining space of a row with
 * other cells
 */
export class HybridFluidFluidCell extends LayoutCell {
    static template = "mail.HybridFluidCell";
}

import { xml } from "@odoo/owl";
import { renderToFragment } from "@web/core/utils/render";

export class NodePositionManager extends Array {
    registerNodes(nodes) {
        const nodeIds = [];
        for (const node of nodes) {
            nodeIds.push(this.length);
            this.push(node);
        }
        return nodeIds;
    }

    setNodePositions(fragment) {
        for (const nodePosition of fragment.querySelectorAll("node-position[data-id]")) {
            const node = this[nodePosition.dataset.id];
            if (node) {
                nodePosition.before(this[nodePosition.dataset.id]);
            }
            nodePosition.remove();
        }
    }

    renderContext(nodes) {
        return {
            nodeIds: this.registerNodes(nodes),
        };
    }

    get template() {
        return "mail.NodePositionManager";
    }
}

class ObjectMap extends Map {
    get(key) {
        if (!this.has(key)) {
            this.set(key, {});
        }
        return super.get(key);
    }
}

/**
 * TODO EGGMAIL: instead of padding/rect, use style or styleInfo object?
 * what we want to achieve: set attributes in the template (style included)
 *
 * -> and we may want to use attributes on different layers of the template
 * -> so we probably need a named system, slot default is on the root, then
 * other slots will have to be named
 */
export class LayoutModel {
    static template = xml``;
    refToAttributes = new ObjectMap();
    refToStyles = new ObjectMap();

    get template() {
        return this.constructor.template;
    }

    renderAttributes(ref) {
        return Object.assign({}, this.refToAttributes.get(ref) ?? {}, {
            style:
                Object.entries(this.refToStyles.get(ref))
                    .map((entry) => entry.join(":"))
                    .join(";") || undefined,
        });
    }

    renderContext(nodePositionManager) {
        return { this: this, nodePositionManager };
    }

    renderToFragment() {
        const nodePositionManager = new NodePositionManager();
        const fragment = renderToFragment(this.template, this.renderContext(nodePositionManager));
        nodePositionManager.setNodePositions(fragment);
        return fragment;
    }
}

export class LayoutTable extends LayoutModel {
    rows = [];

    addRow(row) {
        this.rows.push(row);
    }
}

export class LayoutRow extends LayoutModel {
    cells = [];

    addCell(cell) {
        this.cells.push(cell);
    }
}

export class LayoutCell extends LayoutModel {
    constructor(childNodes) {
        super();
        this.childNodes = childNodes ?? [];
    }
}

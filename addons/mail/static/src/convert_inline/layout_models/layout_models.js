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

class SetMap extends Map {
    stringSeparator = " ";
    get(key) {
        if (!this.has(key)) {
            this.set(key, new Set());
        }
        return super.get(key);
    }
    union(iterable, key) {
        return this.applySetOperation(iterable, key, "union");
    }
    intersection(iterable, key) {
        return this.applySetOperation(iterable, key, "intersection");
    }
    difference(iterable, key) {
        return this.applySetOperation(iterable, key, "difference");
    }
    applySetOperation(iterable, key, operation) {
        if (typeof iterable === "string") {
            iterable = iterable.split(this.stringSeparator).filter(Boolean);
        }
        return this.set(key, this.get(key)[operation](new Set(iterable)));
    }
}

class ObjectMap extends Map {
    get(key) {
        if (!this.has(key)) {
            this.set(key, {});
        }
        return super.get(key);
    }
    assign(source, key) {
        return Object.assign(this.get(key), source);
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
    refToClasses = new SetMap();
    refToStyles = new ObjectMap();

    constructor() {
        // TODO EGGMAIL: maybe remove the generic class?
        // Generic class for every layoutModel root element
        this.setAttributes({ classes: "o-ci" });
    }

    get template() {
        return this.constructor.template;
    }

    setAttributes({ attributes = {}, classes = "", styles = {} } = {}, ref) {
        this.refToAttributes.assign(attributes, ref);
        this.refToStyles.assign(styles, ref);
        this.refToClasses.union(classes, ref);
    }

    renderAttributes(ref) {
        return Object.assign(
            {},
            this.refToAttributes.get(ref),
            { class: [...this.refToClasses.get(ref).values()].join(" ") || undefined },
            {
                // TODO EGGMAIL: protect against style entries without key/value ?
                style:
                    Object.entries(this.refToStyles.get(ref))
                        .filter((entry) => entry[1] !== undefined)
                        .map((entry) => `${entry.join(":")};`)
                        .join("") || undefined,
            }
        );
    }

    renderContext(nodePositionManager) {
        return { model: this, nodePositionManager };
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

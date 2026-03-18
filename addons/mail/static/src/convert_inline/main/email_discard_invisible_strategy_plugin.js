import { Plugin } from "../plugin";
import { EMAIL_DESKTOP_DIMENSIONS } from "../hooks";
import { registry } from "@web/core/registry";
import { useShorthands } from "../core/hooks";

export class DiscardInvisibleStrategyPlugin extends Plugin {
    static id = "discardInvisibleStrategy";
    static dependencies = ["layoutSnapshotCache", "responsive"];
    resources = {
        should_use_discard_strategy_predicates: this.isInvisible.bind(this),
    };

    setup() {
        useShorthands(this, "layoutSnapshotCache", ["getBoundingClientRect"]);
    }

    isInvisible({ nodeInfo, layoutToBlocks }) {
        let { rect } =
            layoutToBlocks.get(EMAIL_DESKTOP_DIMENSIONS)?.get(nodeInfo.referenceNode) ?? {};
        if (!rect) {
            rect = this.getBoundingClientRect(nodeInfo.referenceNode);
        }
        if (rect?.width === 0 || rect?.height === 0) {
            return true;
        }
    }
}

registry
    .category("mail-html-conversion-main-plugins")
    .add(DiscardInvisibleStrategyPlugin.id, DiscardInvisibleStrategyPlugin);

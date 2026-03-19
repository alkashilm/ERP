import { withSequence } from "@html_editor/utils/resource";
import { Plugin } from "../plugin";
import { useShorthands } from "./hooks";
import { registry } from "@web/core/registry";

export class LayoutStrategyPlugin extends Plugin {
    static id = "layoutStrategy";
    static dependencies = ["vDom", "math"];
    resources = {
        reference_content_loaded_handlers: withSequence(
            Infinity,
            this.applyLayoutStrategies.bind(this)
        ),
    };

    setup() {
        useShorthands(this, "vDom", [
            "createReferenceTreeWalker",
            "getNodeInfo",
            "processChildNodes",
        ]);
    }

    applyLayoutStrategies() {
        // TODO EGGMAIL: create a tree walker to go over every node in the reference
        // every node should have a "strategy" resulting in a fragment, even if
        // it's ignore/do nothing/skip descendants
        // treeWalker could/should ignore descendants of nodes where the strategy
        // is to ignore descendants
        // review current rendering loop and how it applies fragments
        const rejectedNodes = new WeakSet();
        const treeWalker = this.createReferenceTreeWalker((node) => {
            if (rejectedNodes.has(node)) {
                // TODO EGGMAIL: evaluate if we should apply the Reject strategy
                // on rejectedNodes instead of rejecting them here?
                // or we can just ignore nodes without a strategy during vdom
                return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
        });
        let node = treeWalker.root;
        do {
            const nodeInfo = this.getNodeInfo(node);
            this.applyLayoutStrategy(nodeInfo);
            if (nodeInfo.isDiscarded) {
                this.processChildNodes(node, (child) => {
                    rejectedNodes.add(child);
                });
            }
        } while ((node = treeWalker.nextNode()));
    }

    applyLayoutStrategy(nodeInfo) {
        if (!nodeInfo.hasLayoutStrategy) {
            const nodeAnalysis = this.processThrough("node_layout_strategy_analysis_processors", {
                nodeInfo,
            });
            if (!this.delegateTo("apply_layout_strategy_overrides", nodeAnalysis)) {
                // Define default layout strategy (use an exact clone in the final render)
                nodeInfo.defineLayoutStrategy({ strategy: LayoutStrategyPlugin.id });
            }
            console.log(nodeAnalysis, nodeAnalysis.nodeInfo.strategy.replace("Strategy", ""));
        }
    }
}

registry
    .category("mail-html-conversion-core-plugins")
    .add(LayoutStrategyPlugin.id, LayoutStrategyPlugin);

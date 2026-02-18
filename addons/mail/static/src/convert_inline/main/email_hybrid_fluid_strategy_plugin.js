import { registry } from "@web/core/registry";
import { Plugin } from "../plugin";
import { EMAIL_DESKTOP_DIMENSIONS } from "../hooks";
import {
    HybridFluidResponsiveCell,
    HybridFluidResponsiveRow,
    HybridFluidTable,
} from "../layout_models/hybrid_fluid_models";
import { useShorthands } from "../core/hooks";

export class HybridFluidStrategyPlugin extends Plugin {
    static id = "hybridFluidStrategy";
    static dependencies = ["vDom"];
    resources = {
        apply_layout_strategy_overrides: this.applyLayoutStrategy.bind(this),
    };

    setup() {
        useShorthands(this, "vDom", ["getNodeInfo"]);
    }

    /**
     * Attempt1:
     * apply strategy on ROW element, and use COL elements as Cells
     * don't absorb nodes above, and don't absorb col elements
     * TODO EGGMAIL: reevaluate absorption
     */
    applyLayoutStrategy(nodeAnalysis) {
        const { nodeInfo, layoutToBlocks } = nodeAnalysis;
        const desktopBlocks = layoutToBlocks
            .get(EMAIL_DESKTOP_DIMENSIONS)
            ?.get(nodeInfo.referenceNode);
        if (!desktopBlocks || !desktopBlocks.bands.some((band) => band.clusters.length > 1)) {
            return;
        }
        nodeInfo.defineLayoutStrategy({ origin: HybridFluidStrategyPlugin.id });
        this.buildFragment(nodeAnalysis);
        return true;
    }

    // TODO EGGMAIL: implement heuristics to determine when to use which LayoutModel
    // (currently using hybrid-fluid every time)
    // TODO EGGMAIL: identify what logic should be in the strategy and what
    // logic should be in the plugin
    buildFragment({ nodeInfo, layoutToBlocks }) {
        // TODO EGGMAIL: it is primordial that the lazy fragment be computed
        // before building the strategy fragment, evaluate how we can design
        // things to avoid mistakes
        const desktopBlocks = layoutToBlocks
            .get(EMAIL_DESKTOP_DIMENSIONS)
            .get(nodeInfo.referenceNode);
        const table = new HybridFluidTable();
        for (const band of desktopBlocks.bands) {
            const row = new HybridFluidResponsiveRow();
            table.addRow(row);
            for (const cluster of band.clusters) {
                const vNodes = cluster.nodes.map((node) => this.getNodeInfo(node).vNode);
                const cell = new HybridFluidResponsiveCell(vNodes);
                row.addCell(cell);
            }
        }
        // TODO EGGMAIL: should probably copy `class` and `dataset` attributes
        // but maybe the reverse idea: remove every attribute/class that is
        // useless in the email => we will spare a LOT of data/storage
        // Exceptions: qweb instructions/accessibility attributes/...?
        const templateFragment = table.renderToFragment();
        nodeInfo.fragment = templateFragment;
    }
}

registry
    .category("mail-html-conversion-main-plugins")
    .add(HybridFluidStrategyPlugin.id, HybridFluidStrategyPlugin);

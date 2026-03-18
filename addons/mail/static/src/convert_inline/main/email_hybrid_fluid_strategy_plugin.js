import { registry } from "@web/core/registry";
import { Plugin } from "../plugin";
import { EMAIL_DESKTOP_DIMENSIONS, EMAIL_MOBILE_DIMENSIONS } from "../hooks";
// import {
//     HybridFluidResponsiveCell,
//     HybridFluidResponsiveRow,
//     HybridFluidTable,
// } from "../layout_models/hybrid_fluid_models";
import { useShorthands } from "../core/hooks";
import { zip } from "@web/core/utils/arrays";

export class HybridFluidStrategyPlugin extends Plugin {
    static id = "hybridFluidStrategy";
    static dependencies = ["responsive", "vDom"];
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
        const { nodeInfo } = nodeAnalysis;
        if (!this.hasHybridFluidLayout(nodeAnalysis)) {
            // detect hybrid fluid "rows"
            // -> detect a band with multiple clusters inside a block
            // -> look in mobile mode, the amount of bands should be different
            // -> should not be captured by table, since the table strictly verifies
            // that the amount of bands is the same
            return;
        }
        nodeInfo.defineLayoutStrategy({ strategy: HybridFluidStrategyPlugin.id });
        this.buildFragment(nodeAnalysis);
        return true;
    }

    hasHybridFluidLayout({ nodeInfo, layoutToBlocks }) {
        let isHybridFluidCandidate;
        const mobileBlocks = layoutToBlocks.get(EMAIL_MOBILE_DIMENSIONS);
        const desktopBlocks = layoutToBlocks.get(EMAIL_DESKTOP_DIMENSIONS);
        const mobileBlock = mobileBlocks?.get(nodeInfo.referenceNode);
        const desktopBlock = desktopBlocks?.get(nodeInfo.referenceNode);
        if (!desktopBlock || !mobileBlock) {
            return;
        }
        if (desktopBlock.bands.length !== mobileBlock.bands.length) {
            isHybridFluidCandidate = true;
        } else {
            for (const [dBand, mBand] of zip(desktopBlock.bands, mobileBlock.bands)) {
                if (dBand.clusters.length !== mBand.clusters.length) {
                    isHybridFluidCandidate = true;
                    break;
                }
            }
        }
        return isHybridFluidCandidate;
    }

    // TODO EGGMAIL NOW: redo the rendering, use the simpler solution by la meuf
    // TODO EGGMAIL: implement heuristics to determine when to use which LayoutModel
    // (currently using hybrid-fluid every time)
    // TODO EGGMAIL: identify what logic should be in the strategy and what
    // logic should be in the plugin
    buildFragment({ nodeInfo, layoutToBlocks }) {
        // TODO EGGMAIL NOW: render fragment
        nodeInfo.fragment;
        // const desktopBlocks = layoutToBlocks
        //     .get(EMAIL_DESKTOP_DIMENSIONS)
        //     .get(nodeInfo.referenceNode);
        // const table = new HybridFluidTable();
        // for (const band of desktopBlocks.bands) {
        //     const row = new HybridFluidResponsiveRow();
        //     table.addRow(row);
        //     for (const cluster of band.clusters) {
        //         const vNodes = cluster.nodes.map((node) => this.getNodeInfo(node).vNode);
        //         const cell = new HybridFluidResponsiveCell(vNodes);
        //         row.addCell(cell);
        //     }
        // }
        // // TODO EGGMAIL: should probably copy `class` and `dataset` attributes
        // // but maybe the reverse idea: remove every attribute/class that is
        // // useless in the email => we will spare a LOT of data/storage
        // // Exceptions: qweb instructions/accessibility attributes/...?
        // const templateFragment = table.renderToFragment();
        // nodeInfo.fragment = templateFragment;
    }
}

registry
    .category("mail-html-conversion-main-plugins")
    .add(HybridFluidStrategyPlugin.id, HybridFluidStrategyPlugin);

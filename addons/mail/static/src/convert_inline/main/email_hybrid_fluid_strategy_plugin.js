import { registry } from "@web/core/registry";
import { Plugin } from "../plugin";
import { EMAIL_DESKTOP_DIMENSIONS, EMAIL_MOBILE_DIMENSIONS } from "../hooks";
// import {
//     HybridFluidResponsiveCell,
//     HybridFluidResponsiveRow,
//     HybridFluidTable,
// } from "../layout_models/hybrid_fluid_models";

import { zip } from "@web/core/utils/arrays";
import {
    HybridFluidCell,
    HybridFluidEmptyCell,
    HybridFluidRow,
} from "../layout_models/hybrid_fluid_models";

export class HybridFluidStrategyPlugin extends Plugin {
    static id = "hybridFluidStrategy";
    static dependencies = ["layoutSnapshotCache", "math", "responsive", "vDom"];
    resources = {
        apply_layout_strategy_overrides: this.applyLayoutStrategy.bind(this),
    };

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

    buildFragment({ nodeInfo, layoutToBlocks }) {
        const desktopBlocks = layoutToBlocks.get(EMAIL_DESKTOP_DIMENSIONS);
        const desktopBlock = desktopBlocks?.get(nodeInfo.referenceNode);
        const rows = [];
        // TODO EGGMAIL: some values for text-align are not supported
        // getStylePropertyValue should probably filter values and only
        // return what is allowed
        const styleContext = {
            textAlign: this.getStylePropertyValue(nodeInfo.referenceNode, "text-align"),
            fontSize: this.getStylePropertyValue(nodeInfo.referenceNode, "font-size"),
        };
        for (const band of desktopBlock.bands) {
            const row = new HybridFluidRow();
            rows.push(row);
            if (!this.isZero(desktopBlock.padding.left)) {
                row.addCell(
                    new HybridFluidEmptyCell([], { maxWidth: `${desktopBlock.padding.left}px` })
                );
            }
            for (let i = 0; i < band.clusters.length; i++) {
                const cluster = band.clusters[i];
                const vNodes = cluster.nodes.map((node) => this.getNodeInfo(node).vNode);
                const cell = new HybridFluidCell(
                    vNodes,
                    { maxWidth: `${cluster.rect.width}px` },
                    styleContext
                );
                row.addCell(cell);
                const nextCluster = band.clusters[i + 1];
                if (!nextCluster) {
                    continue;
                }
                const gap = this.gapX(cluster.rect, nextCluster.rect);
                if (gap > 0) {
                    row.addCell(new HybridFluidEmptyCell([], { maxWidth: `${gap}px` }));
                }
            }
            if (!this.isZero(desktopBlock.padding.right)) {
                row.addCell(
                    new HybridFluidEmptyCell([], { maxWidth: `${desktopBlock.padding.right}px` })
                );
            }
        }
        const fragment = this.config.referenceDocument.createDocumentFragment();
        const templateNode = nodeInfo.referenceNode.cloneNode();
        templateNode.append(...rows.map((row) => row.renderToFragment()));
        fragment.append(templateNode);
        nodeInfo.fragment = fragment;
        this.trigger("template_node_created_handlers", {
            nodeInfo,
            templateNode,
        });
    }
}

registry
    .category("mail-html-conversion-main-plugins")
    .add(HybridFluidStrategyPlugin.id, HybridFluidStrategyPlugin);

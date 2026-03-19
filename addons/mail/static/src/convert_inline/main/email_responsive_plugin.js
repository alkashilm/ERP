import { Plugin } from "../plugin";
import { registry } from "@web/core/registry";
import { EMAIL_DESKTOP_DIMENSIONS, EMAIL_MOBILE_DIMENSIONS } from "../hooks";
import { memoize } from "@web/core/utils/functions";
import { useShorthands } from "../core/hooks";
import { Band, Block, Cluster } from "./email_responsive_models";
import { blockTagNames } from "@html_editor/utils/blocks";

export class ResponsivePlugin extends Plugin {
    static id = "responsive";
    static dependencies = ["layoutSnapshotCache", "vDom"];
    resources = {
        node_layout_strategy_analysis_processors: this.provideLayoutToBlocks.bind(this),
        on_parse_layout_with_dimensions_handlers: this.computeBlocks.bind(this),
        reference_content_loaded_handlers: this.computeEmailHtmlStructure.bind(this),
        update_layout_dimensions_handlers: this.onUpdateLayoutDimensions.bind(this),
    };

    setup() {
        useShorthands(this, "layoutSnapshotCache", [
            "getBoundingClientRect",
            "getNodeClusterRange",
            "getStylePropertyValue",
        ]);
        useShorthands(this, "vDom", ["createReferenceTreeWalker", "processChildNodes"]);
        this.layoutToFilters = new Map(); // layoutDimensions (desktop/mobile) -> filterClusterNodes function
        this.layoutToBlocks = new Map(); // layoutDimensions (desktop/mobile) -> map: element -> Block
        this.layoutToClusters = new Map(); // layoutDimensions (desktop/mobile) -> map: parent -> Array<Cluster>
        this.math = this.getResponsiveUtils();
    }

    /**
     * TODO EGGMAIL: maybe refactor and make plugin functions instead
     */
    getResponsiveUtils() {
        // TODO EGGMAIL: evaluate if 0.25 - 1 is a reasonable range for epsilon (or if it should be increased)
        const epsilon = Math.min(
            1,
            Math.max(0.25, 1 / this.config.referenceDocument.defaultView.devicePixelRatio)
        );
        const isNegativeZero = (value) => value < 0 && value > -epsilon;
        const isPositiveZero = (value) => value > 0 && value < epsilon;
        const isZero = (value) => isPositiveZero(value) || isNegativeZero(value);
        const getDX = ({ left: l1, right: r1 }, { left: l2, right: r2 }) =>
            Math.max(l1, l2) - Math.min(r1, r2);
        const getDY = ({ top: t1, bottom: b1 }, { top: t2, bottom: b2 }) =>
            Math.max(t1, t2) - Math.min(b1, b2);
        const getOverlapX = (rect1, rect2) => {
            const dx = getDX(rect1, rect2);
            return isZero(dx) ? 0 : Math.max(0, -dx);
        };
        const getOverlapY = (rect1, rect2) => {
            const dy = getDY(rect1, rect2);
            return isZero(dy) ? 0 : Math.max(0, -dy);
        };
        const getGapX = (rect1, rect2) => {
            const dx = getDX(rect1, rect2);
            return isZero(dx) ? 0 : Math.max(0, dx);
        };
        const getGapY = (rect1, rect2) => {
            const dy = getDY(rect1, rect2);
            return isZero(dy) ? 0 : Math.max(0, dy);
        };
        const getSiblingSpacing = (siblingRect1, siblingRect2) => ({
            // TODO EGGMAIL: reconsider the 4x4 quadrant with 2 empty space cells,
            // sometimes it may be better to approximate to a row/column if the
            // spaces are not meaningful. And the reverse is also true, sometimes
            // it may be useful to handle a double overlap as rows/columns.
            row: !getOverlapX(siblingRect1, siblingRect2),
            column: !getOverlapY(siblingRect1, siblingRect2),
            gapX: getGapX(siblingRect1, siblingRect2),
            gapY: getGapY(siblingRect1, siblingRect2),
        });
        const getContainerPadding = (innerRect, outerRect) => {
            const { left: li, right: ri, top: ti, bottom: bi } = innerRect;
            const { left: lo, right: ro, top: to, bottom: bo } = outerRect;
            // TODO EGGMAIL: reconsider: do not allow inner elements to overflow outside
            // of their parent (such overflow will be ignored)
            const top = ti - to;
            const left = li - lo;
            const bottom = bo - bi;
            const right = ro - ri;
            return {
                top: isZero(top) ? 0 : Math.max(0, top),
                left: isZero(left) ? 0 : Math.max(0, left),
                bottom: isZero(bottom) ? 0 : Math.max(0, bottom),
                right: isZero(right) ? 0 : Math.max(0, right),
            };
        };
        return {
            getOverlapX,
            getOverlapY,
            getGapX,
            getGapY,
            getSiblingSpacing,
            getContainerPadding,
        };
    }

    getLayoutToBlocks() {
        if (!this.layoutToBlocks.has(this.layoutDimensions)) {
            this.layoutToBlocks.set(this.layoutDimensions, new WeakMap());
        }
        return this.layoutToBlocks.get(this.layoutDimensions);
    }

    getLayoutToClusters() {
        if (!this.layoutToClusters.has(this.layoutDimensions)) {
            this.layoutToClusters.set(this.layoutDimensions, new WeakMap());
        }
        return this.layoutToClusters.get(this.layoutDimensions);
    }

    getLayoutFilter() {
        if (!this.layoutToFilters.has(this.layoutDimensions)) {
            const ignoredNodes = new WeakSet();
            const filterClusterNodes = memoize((node) => {
                this.computeClusters(node, ignoredNodes);
            });
            this.layoutToFilters.set(this.layoutDimensions, (node) => {
                if (ignoredNodes.has(node)) {
                    return NodeFilter.FILTER_REJECT;
                }
                filterClusterNodes(node);
                return NodeFilter.FILTER_ACCEPT;
            });
        }
        return this.layoutToFilters.get(this.layoutDimensions);
    }

    /**
     * Custom `isBlock` function using the email_layout_snapshot_cache
     */
    isBlock(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) {
            return false;
        }
        if (node.nodeName === "BR") {
            // see html_editor isBlock for explanation (browser compatibility)
            return false;
        }
        const display = this.getStylePropertyValue(node, "display");
        if (display && display !== "none") {
            return !display.includes("inline") && display !== "contents";
        }
        return blockTagNames.includes(node.nodeName);
    }

    // Algorithm to organize blocks between each other in a email sensible way.
    // It will completely disregard the style of the reference, and only
    // consider the desktop dimensions as well as the mobile dimensions of each
    // block. It will consider overlapping blocks as a whole if they overlap in
    // mobile and in desktop modes

    computeEmailHtmlStructure() {
        this.parseWithDimensions(EMAIL_DESKTOP_DIMENSIONS);
        this.parseWithDimensions(EMAIL_MOBILE_DIMENSIONS);
    }

    provideLayoutToBlocks(nodeAnalysis) {
        return Object.assign(nodeAnalysis, { layoutToBlocks: this.layoutToBlocks });
    }

    parseWithDimensions(dimensions) {
        const originalDimensions = this.layoutDimensions;
        if (this.layoutDimensions.width !== dimensions.width) {
            this.config.updateLayoutDimensions(dimensions);
        }
        // TODO EGGMAIL: should we loop over every node and trigger an event
        // on a node level, or should we allow plugins to parse the reference
        // independently (which prevents parallelization of measurements on the same element),
        // but require more complex logic to determine if a measurement has to be done in
        // the first place? Currently letting every plugin loop over the reference as they see
        // fit, to refactor if needed.
        this.trigger("on_parse_layout_with_dimensions_handlers", { dimensions });
        if (this.layoutDimensions.width !== originalDimensions.width) {
            this.config.updateLayoutDimensions(originalDimensions);
        }
    }

    /**
     * TODO EGGMAIL: DISCLAIMER:
     * Only consider clusters of elements that are direct childNodes of their parent
     * any style that disregard the DOM hierarchy (eg position: absolute) is not
     * supported
     */
    computeClusters(parent, ignoredInlineNodes) {
        const clusters = [];
        this.processChildNodes(parent, (child) => {
            const isBlock = this.isBlock(child);
            const prevCluster = clusters.at(-1);
            const cluster =
                isBlock || !prevCluster || prevCluster.isBlock
                    ? new Cluster([child], isBlock)
                    : prevCluster;
            if (!isBlock) {
                ignoredInlineNodes.add(child);
            }
            if (cluster !== prevCluster) {
                clusters.push(cluster);
            } else {
                cluster.nodes.push(child);
            }
        });
        this.getLayoutToClusters().set(parent, clusters);
        return clusters;
    }

    /**
     * TODO EGGMAIL NOW: consider cases where content overflows from its container block
     * is the computation here broken? What is the boundingclientrect of an
     * overflowing content?
     */
    computeLayoutBands(clusters) {
        let bands = new Set();
        for (const cluster of clusters) {
            const nodes = cluster.nodes;
            cluster.rect = this.getBoundingClientRect(
                cluster.isBlock
                    ? cluster.nodes[0]
                    : this.getNodeClusterRange(nodes.at(0), nodes.at(-1))
            );
            if (cluster.rect.height === 0 || cluster.rect.width === 0) {
                continue;
            }
            const bandCandidates = [];
            for (const band of bands) {
                if (this.math.getOverlapY(band, cluster.rect)) {
                    bandCandidates.push(band);
                }
            }
            let band = bandCandidates.shift();
            if (!band) {
                band = new Band();
                bands.add(band);
            }
            bands = bands.difference(new Set(bandCandidates));
            for (const candidate of bandCandidates) {
                band.merge(candidate);
            }
            band.addCluster(cluster);
        }
        for (const band of bands) {
            // TODO EGGMAIL: sorting is not perfect (clusters with same center position are "identical")
            band.clusters.sort((cluster1, cluster2) => {
                const { left: l1, width: w1 } = cluster1;
                const { left: l2, width: w2 } = cluster2;
                return l1 + w1 / 2 - (l2 + w2 / 2);
            });
        }
        return Array.from(bands).sort((band1, band2) => band1.top - band2.top);
    }

    computeBlock(element, bands) {
        const block = new Block(element, bands, this.getBoundingClientRect(element));
        const firstBand = block.bands.at(0);
        const lastBand = block.bands.at(-1);
        const rect = block.rect;
        const bandsRect = {
            top: firstBand?.top ?? rect.top,
            bottom: lastBand?.bottom ?? rect.bottom,
        };
        for (const band of bands) {
            for (const cluster of band.clusters) {
                if (bandsRect.left === undefined || cluster.rect.left < bandsRect.left) {
                    bandsRect.left = cluster.rect.left;
                }
                if (bandsRect.right === undefined || cluster.rect.right > bandsRect.right) {
                    bandsRect.right = cluster.rect.right;
                }
            }
        }
        bandsRect.left ??= rect.left;
        bandsRect.right ??= rect.right;
        block.padding = this.math.getContainerPadding(bandsRect, rect);
        return block;
    }

    computeBlocks() {
        const elementToBlocks = this.getLayoutToBlocks();
        const filter = this.getLayoutFilter();
        const treeWalker = this.createReferenceTreeWalker(filter);
        let element = treeWalker.root;
        filter(element);
        do {
            const clusters = this.getLayoutToClusters().get(element);
            const bands = this.computeLayoutBands(clusters);
            const block = this.computeBlock(element, bands);
            elementToBlocks.set(element, block);
        } while ((element = treeWalker.nextNode()));
    }

    onUpdateLayoutDimensions(layoutDimensions) {
        this.layoutDimensions = layoutDimensions;
    }
}

registry.category("mail-html-conversion-main-plugins").add(ResponsivePlugin.id, ResponsivePlugin);

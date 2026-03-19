import { Component, onWillUpdateProps } from "@odoo/owl";
import { BadgeTag } from "@web/core/tags_list/badge_tag";
import { useState } from "@web/owl2/utils";

export class TagsList extends Component {
    static template = "web.TagsList";
    static components = { BadgeTag };
    static props = {
        slots: { type: Object },
        tags: { type: Array, element: Object },
        visibleItemsLimit: { type: Number },
        forceExpand: { type: Boolean, optional: true },
    };

    setup() {
        this.state = useState({ expanded: false, forceExpand: this.props.forceExpand });
        onWillUpdateProps((nextProps) => {
            if (nextProps.forceExpand != this.props.forceExpand) {
                this.state.forceExpand = nextProps.forceExpand;
            }
        });
    }

    get invisibleTags() {
        return this.props.tags.slice(this.visibleTagCount);
    }

    expandTags() {
        this.state.expanded = true;
    }

    get visibleTagCount() {
        const noExpandOverride = this.state.forceExpand === undefined;
        if (this.state.forceExpand || (this.state.expanded === true && noExpandOverride)) {
            return this.props.tags.length;
        }
        // remove an item to display the counter instead
        const counter = this.props.tags.length > this.props.visibleItemsLimit ? 1 : 0;
        return this.props.visibleItemsLimit - counter;
    }

    get visibleTags() {
        return this.props.tags.slice(0, this.visibleTagCount);
    }
}

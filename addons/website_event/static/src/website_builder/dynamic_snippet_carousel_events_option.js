import { registry } from "@web/core/registry";
import { DynamicSnippetEventsOption } from "./dynamic_snippet_events_option";

export class DynamicSnippetCarouselEventsOption extends DynamicSnippetEventsOption {
    static id = "dynamic_snippet_carousel_events_option";
    static template = "website_event.DynamicSnippetCarouselEventsOption";
}

registry
    .category("website-options")
    .add(DynamicSnippetCarouselEventsOption.id, DynamicSnippetCarouselEventsOption);

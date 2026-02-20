import { Avatar } from "@mail/views/web/fields/avatar/avatar";
import { HierarchyRenderer } from "@web_hierarchy/hierarchy_renderer";

export class ContactsHierarchyRenderer extends HierarchyRenderer {
    static template = "contacts.ContactsHierarchyRenderer";
    static components = {
        ...HierarchyRenderer.components,
        Avatar,
    };
}

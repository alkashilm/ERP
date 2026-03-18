/** @odoo-module **/

import { registry } from "@web/core/registry";
import { Many2ManyTagsField, many2ManyTagsField } from "@web/views/fields/many2many_tags/many2many_tags_field";
import { Many2XAutocomplete } from "@web/views/fields/relational_utils";

export class Many2XAutocompleteMatching extends Many2XAutocomplete {
    get searchSpecification() {
        return {
            ...super.searchSpecification,
            applicant_matching_score: {},
            no_of_recruitment: {},
        };
    }

    async search() {
        const records = await super.search(...arguments);
        records.sort((a, b) => {
            const targetA = (a.no_of_recruitment || 0) > 0;
            const targetB = (b.no_of_recruitment || 0) > 0;
            if (targetA !== targetB) {
                return targetB - targetA;
            }
            const scoreA = a.applicant_matching_score || 0;
            const scoreB = b.applicant_matching_score || 0;
            return scoreB - scoreA;
        });
        return records;
    }
}

export class Many2ManyTagsMatchingField extends Many2ManyTagsField {
    static components = {
        ...Many2ManyTagsField.components,
        Many2XAutocomplete: Many2XAutocompleteMatching,
    };
}

export const many2ManyTagsMatchingField = {
    ...many2ManyTagsField,
    component: Many2ManyTagsMatchingField,
};

registry.category("fields").add("many2many_tags_matching", many2ManyTagsMatchingField);

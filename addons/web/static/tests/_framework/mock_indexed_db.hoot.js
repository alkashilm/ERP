import { afterEach } from "@odoo/hoot";
import { normalizedMatch } from "@web/core/l10n/utils";

export function mockIndexedDB(_name, { fn }) {
    return (requireModule, ...args) => {
        const indexedDBModule = fn(requireModule, ...args);

        const { IndexedDB } = indexedDBModule;
        let dbs = {};
        afterEach(() => {
            dbs = {};
        });
        class MockedIndexedDB {
            constructor(name) {
                if (!dbs[name]) {
                    dbs[name] = {};
                }
                this.mockIndexedDB = dbs[name];
            }

            async getAllEntries(table) {
                return Object.entries(this.mockIndexedDB[table] || {}).map(([key, value]) => ({
                    key,
                    value,
                }));
            }

            async write(table, key, value) {
                if (!(table in this.mockIndexedDB)) {
                    this.mockIndexedDB[table] = {};
                }
                this.mockIndexedDB[table][key] = value;
            }

            async writeMultiple(table, items) {
                if (!(table in this.mockIndexedDB)) {
                    this.mockIndexedDB[table] = {};
                }
                for (const item of items) {
                    this.mockIndexedDB[table][item.key] = item.value;
                }
            }

            async deleteDatabase() {
                this.mockIndexedDB = {};
            }

            async read(table, key) {
                return this.mockIndexedDB[table]?.[key];
            }

            async search(table, term, count = 8) {
                const targetTable = this.mockIndexedDB[table];
                if (!targetTable) {
                    return [];
                }
                if (!term) {
                    return this.getAllKeys(table);
                }
                const results = [];
                for (const [key, value] of Object.entries(targetTable)) {
                    if (normalizedMatch(value, term).match) {
                        results.push({ key, value });
                        if (results.length === count) {
                            break;
                        }
                    }
                }
                return results;
            }

            async getAllKeys(table) {
                return Object.keys(this.mockIndexedDB[table] || {});
            }

            async delete(table, key) {
                delete this.mockIndexedDB[table][key];
            }

            async invalidate(tables = null) {
                if (tables) {
                    tables = typeof tables === "string" ? [tables] : tables;
                    for (const table of tables) {
                        if (table.endsWith("*")) {
                            const prefix = table.slice(0, -1);
                            for (const tableWithPrefix of Object.keys(this.mockIndexedDB).filter(
                                (t) => t.startsWith(prefix)
                            )) {
                                this.mockIndexedDB[tableWithPrefix] = {};
                            }
                        } else {
                            if (table in this.mockIndexedDB) {
                                this.mockIndexedDB[table] = {};
                            }
                        }
                    }
                } else {
                    this.mockIndexedDB = {};
                }
            }
        }

        return Object.assign(indexedDBModule, {
            IndexedDB: MockedIndexedDB,
            _OriginalIndexedDB: IndexedDB,
        });
    };
}

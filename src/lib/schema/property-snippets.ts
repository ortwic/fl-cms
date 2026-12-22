import yaml from 'js-yaml';
import type { EnumValues, PropertyRecord } from '../packages/firecms_core/types/properties.simple';
import type { TargetLevel } from '../directives/schema-editor.type';
import { ARRAY_KEY } from '../directives/schemaLevels';
import type { EditedProperty, SnippetDataType, TypeGroup } from './property-snippets.type';

/**
 * What the type menu offers. A group with several types is one entry, the dialog then has a select for the data type.
 * Only types without child properties belong into such a group, a switch would have to move or drop the children.
 */
export const typeGroups: TypeGroup[] = [
    { label: 'string', types: ['string'] },
    { label: 'url', types: ['url'] },
    { label: 'file', types: ['file'] },
    { label: 'number', types: ['number'] },
    { label: 'boolean', types: ['boolean'] },
    { label: 'date', types: ['date'] },
    { label: 'reference', types: ['reference'] },
    { label: 'array', types: ['array'] },
    { label: 'map', types: ['map'] },
    { label: 'set', types: ['set'] },
    { label: 'dict', types: ['dict'] },
];

/** YAML lines of a mapping. */
const dumpLines = (value: Record<string, unknown>) =>
    yaml
        .dump(value, { lineWidth: -1, styles: { '!!null': 'empty' } })
        .trimEnd()
        .replace(/:[ \t]+$/gm, ':') // `key: ` for an empty value
        .split('\n');

/** YAML lines of one property entry. */
const dumpEntry = (key: string, property: Record<string, unknown>) => dumpLines({ [key.trim()]: property });

/** Text and range for `EditorHandle.insert`. */
function insertLines(level: TargetLevel, lines: string[]) {
    const text = lines.map((line) => level.indent + line).join('\n');
    const onRoot = level.empty && !level.path.length;
    return { text: onRoot ? text : `\n${text}`, range: level.range };
}

/** Text for the range of an existing entry, the first line starts at the key already. */
const updateLines = (level: TargetLevel, lines: string[]) =>
    lines.map((line, index) => (index ? level.indent + line : line)).join('\n');

/**
 * Removes what the dialog leaves empty (`''`, `undefined`, `NaN`, `[]`), also in nested settings like `storage`.
 * An object that becomes empty is removed, too. `null` stays (an empty `properties:`), and so do the child properties,
 * they are not touched.
 */
function prune<T extends Record<string, any>>(node: T): T {
    for (const [key, value] of Object.entries(node)) {
        if (key === 'properties') {
            continue;
        }
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            prune(value);
            if (!Object.keys(value).length) {
                delete (node as Record<string, any>)[key];
            }
        } else if (value === '' || value === undefined || Number.isNaN(value) || (Array.isArray(value) && !value.length)) {
            delete (node as Record<string, any>)[key];
        }
    }
    return node;
}

export function loadProperty(existing: EditedProperty | undefined, type: SnippetDataType, siblings: PropertyRecord): Record<string, any> {
    function withShells(value: Record<string, any>) {
        if (type === 'file') {
            value.storage ??= {};
        }
        if (type === 'set') {
            value.oneOf ??= {};
        }
        return value;
    }

    return withShells(existing?.key ? existing.property : createProperty(type, siblings));
}

/**
 * A new property of the data type. The keys are created in the order they are written to YAML, the empty ones are
 * removed by `prune`. A setting that is not there has its default, so a flag is never written for its default.
 */
function createProperty(dataType: SnippetDataType, siblings: PropertyRecord): Record<string, any> {
    const orders = Object.values(siblings)
        .map((property) => property?.order)
        .filter((order): order is number => typeof order === 'number');
    const order = orders.length ? Math.max(...orders) + 1 : undefined;
    const head = { name: '', order, description: '' };
    const tail = { columnWidth: undefined, readOnly: undefined, editable: undefined, hideFromCollection: undefined };

    switch (dataType) {
        case 'string':
            return { dataType, ...head, defaultValue: '', enumValues: [], multiline: undefined, markdown: undefined, previewAsTag: undefined, clearable: undefined, ...tail };
        case 'number':
            return { dataType, ...head, defaultValue: undefined, clearable: undefined, ...tail };
        case 'boolean':
            return { dataType, ...head, defaultValue: undefined, ...tail };
        case 'date':
            return { dataType, ...head, mode: undefined, autoValue: undefined, clearable: undefined, ...tail };
        case 'url':
            return { dataType, ...head, defaultValue: '', url: true, email: undefined, ...tail };
        case 'file':
            return {
                dataType,
                ...head,
                storage: { storagePath: '', fileName: '', acceptedFiles: [], maxSize: undefined, storeUrl: undefined },
                preview: undefined,
                ...tail,
            };
        case 'reference':
            return { dataType, ...head, path: '', previewProperties: [], ...tail };
        case 'array':
            return { dataType, ...head, of: null, expanded: undefined, ...tail };
        case 'map':
            return { dataType, ...head, spreadChildren: undefined, pickOnlySomeKeys: undefined, expanded: undefined, ...tail, properties: null };
        case 'dict':
            return { dataType: 'map', ...head, keyValue: true, expanded: undefined, ...tail };
        case 'set':
            return { dataType, ...head, expanded: undefined, ...tail, oneOf: { typeField: '', valueField: '', properties: null } };
    }
}

/** The `enumValues` as the lines of the text field: `id` or `id: label`. */
export const formatValues = (values: EnumValues | undefined) =>
    (Array.isArray(values) ? values : [])
        .map((entry) => (entry?.label && entry.label !== entry.id ? `${entry.id}: ${entry.label}` : entry?.id))
        .filter(Boolean)
        .join('\n');

/** The reverse of `formatValues`, an empty text gives an empty list (removed by `prune`). */
export const parseValues = (text: string) =>
    text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const colon = line.indexOf(':');
            const id = (colon < 0 ? line : line.slice(0, colon)).trim();
            return { id, label: (colon < 0 ? '' : line.slice(colon + 1).trim()) || id };
        });

/** Text and range for `EditorHandle.insert` of a new property. */
export const createInsert = (level: TargetLevel, key: string, property: Record<string, any>) =>
    insertLines(level, dumpEntry(key, prune(structuredClone(property))));

/** Like `createInsert` for the item of an array: its settings go below `of:` without a key. */
export const createItemInsert = (level: TargetLevel, property: Record<string, any>) =>
    insertLines(level, dumpLines(prune(structuredClone(property))));

/** Text for the range of an existing entry (`PropertyEntry.range`), `property` is the edited copy of it. */
export const createUpdate = (level: TargetLevel, key: string, property: Record<string, any>) =>
    updateLines(level, dumpEntry(key, prune(structuredClone(property))));

/** Properties of the mapping at `path` in the YAML `text`, `undefined` if the text is not valid YAML. */
export function readSiblings(text: string, path: string[]): PropertyRecord | undefined {
    let node: unknown;
    try {
        node = text.trim() ? yaml.load(text) : {};
    } catch {
        return undefined;
    }
    for (const key of path) {
        node = node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : undefined;
    }
    if (node === undefined || node === null) {
        return {};
    }
    return typeof node === 'object' && !Array.isArray(node) ? (node as PropertyRecord) : undefined;
}

/** Error message for a key that cannot be used, `undefined` if it is fine. */
export function checkKey(key: string, siblings: PropertyRecord) {
    const name = key.trim();
    if (!name) {
        return 'A key is required';
    }
    if (Object.hasOwn(siblings, name)) {
        return `The key '${name}' exists already on this level`;
    }
    return undefined;
}

/** Names of the properties from the collection down to the level, e.g. `['content', 'seo']`, empty for the root. */
export function describeTarget(level: TargetLevel) {
    const names: string[] = [];
    for (let i = 0; i < level.path.length; ) {
        names.push(level.path[i++]);
        while (level.path[i] === ARRAY_KEY) {
            i++;
        }
        i += level.path[i] === 'oneOf' ? 2 : level.path[i] === 'properties' ? 1 : 0;
    }
    return names;
}

/** The data type the dialog offers for an existing property, `undefined` if it has none. */
export function detectType(property: unknown): SnippetDataType | undefined {
    const { dataType, keyValue } = (property ?? {}) as Record<string, unknown>;
    // `keyValue` is true or the list of column names
    if (dataType === 'map' && (keyValue === true || Array.isArray(keyValue))) {
        return 'dict';
    }
    return typeGroups.some((group) => group.types.includes(dataType as SnippetDataType)) ? (dataType as SnippetDataType) : undefined;
}

import yaml from 'js-yaml';
import type { EnumValues, PropertyRecord } from '../packages/firecms_core/types/properties.simple';
import type { TargetLevel } from '../directives/schema-editor.type';
import { CONTENT_KEY, HELPER_ID } from '../models/content.type';
import { ARRAY_KEY } from '../directives/schema-yaml-tree';
import type { EditedProperty, SnippetDataType } from './property-snippets.type';
import { toEnumEntries } from '../utils/content.helper';

/** The root of the storage. */
export const DEFAULT_STORAGE_PATH = '/';

/** What the type menu offers. */
export const dataTypes: SnippetDataType[] = ['string', 'url', 'file', 'number', 'boolean', 'date', 'geopoint', 'reference', 'array', 'map', 'set', 'dict'];

/** The content area as it is inserted, with one block type for text. */
export const contentAreaTemplate = {
    name: 'Content',
    dataType: 'set',
    oneOf: { properties: { text: { name: 'Text', dataType: 'string', markdown: true } } },
};

/** Error message if the reserved content key is used for something else than the content area. */
export function checkContentKey(properties: PropertyRecord | null | undefined) {
    const content = properties?.[CONTENT_KEY];
    return content === undefined || content?.dataType === 'set'
        ? undefined
        : `The key '${CONTENT_KEY}' is reserved for the content area, its data type must be 'set'`;
}

const reservedHelperId = `The key '${HELPER_ID}' is reserved for the items of lists`;

const hasHelperKey = (value: unknown): boolean =>
    !!value && typeof value === 'object' && (
        Object.hasOwn(value, HELPER_ID) || Object.values(value).some(hasHelperKey)
    );

/** Error message if the reserved helper id is used as a name anywhere in the schema. */
export function checkHelperId(properties: PropertyRecord | null | undefined) {
    return hasHelperKey(properties) ? reservedHelperId : undefined;
}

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

/** A new property, the first text of a level is suggested for the preview. */
export function suggestPreview(property: Record<string, any>, siblings: PropertyRecord): Record<string, any> {
    const isText = (other: Record<string, any>) => other?.dataType === 'string' && !other.url && !other.storage;
    const isFirstText = isText(property) && !Object.values(siblings).some(isText);
    return isFirstText ? { ...property, showInPreview: true } : property;
}

export function loadProperty(existing: EditedProperty | undefined, type: SnippetDataType, siblings: PropertyRecord): Record<string, any> {
    const property: Record<string, any> = existing?.property ?? createProperty(type, siblings);
    // the fields of the dialog write into these objects
    if (type === 'file') {
        property.storage ??= { storagePath: DEFAULT_STORAGE_PATH };
    }
    if (type === 'set') {
        property.oneOf ??= {};
    }
    return property;
}

/** A new property of the data type with what it cannot be without, the dialog adds the settings that are made. */
function createProperty(dataType: SnippetDataType, siblings: PropertyRecord): Record<string, any> {
    const orders = Object.values(siblings)
        .map((property) => property?.order)
        .filter((order): order is number => typeof order === 'number');
    const order = orders.length ? Math.max(...orders) + 1 : undefined;
    const head = { name: '', order };

    switch (dataType) {
        case 'file':
            return { dataType, ...head, storage: { storagePath: DEFAULT_STORAGE_PATH } };
        case 'url':
            return { dataType, ...head, url: true };
        case 'array':
            return { dataType, ...head, of: null };
        case 'map':
            return { dataType, ...head, properties: null };
        case 'dict':
            return { dataType: 'map', ...head, keyValue: true };
        case 'set':
            return { dataType, ...head, oneOf: { properties: null } };
        default:
            return { dataType, ...head };
    }
}

/** The `enumValues` as the lines of the text field: `id` or `id: label`. */
export const formatValues = (values: EnumValues | undefined) =>
    toEnumEntries(values)
        .map(({ id, label }) => (label !== String(id) ? `${id}: ${label}` : id))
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

/** The mapping at `path` in the YAML `text`, `undefined` if the text is not valid YAML. */
export function readMapping(text: string, path: string[]): PropertyRecord | undefined {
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
    if (name === HELPER_ID) {
        return reservedHelperId;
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
    return dataTypes.includes(dataType as SnippetDataType) ? (dataType as SnippetDataType) : undefined;
}

import yaml from 'js-yaml';
import type { PropertyRecord } from '../packages/firecms_core/types/properties.simple';
import type { TargetLevel } from '../directives/schema-editor.type';
import type { SnippetChoice, SnippetDataType, SnippetField, SnippetType } from './property-snippets.type';

const leadingFields: SnippetField[] = [
    { key: 'name', label: 'Name', kind: 'text' },
    { key: 'order', label: 'Order', kind: 'number' },
    // hardly used by the app, so it is out of the way
    { key: 'description', label: 'Description', kind: 'longtext', group: 'advanced' },
];

const trailingFields: SnippetField[] = [
    { key: 'columnWidth', label: 'Column width (px)', kind: 'number', group: 'advanced' },
    { key: 'readOnly', label: 'Read only', kind: 'flag' },
    { key: 'editable', label: 'Editable', kind: 'flag', checked: true },
    { key: 'hideFromCollection', label: 'Hide from table', kind: 'flag' },
];

const clearable: SnippetField = { key: 'clearable', label: 'Clearable', kind: 'flag' };
const expanded: SnippetField = { key: 'expanded', label: 'Initially expanded', kind: 'flag', checked: true };

/** Everything but `array` (an array cannot hold an array) and `dict` (a `map`). */
const itemTypes: SnippetChoice[] = (['string', 'number', 'boolean', 'date', 'url', 'file', 'reference', 'map', 'set'] as const).map(
    (value) => ({ label: value, value }),
);

/** Fields of the data types, see `properties.simple.ts`. Removing a field from the dialog is removing its line here. */
export const propertyTypes: Record<SnippetDataType, SnippetType> = {
    string: {
        description:
            'Text. Single line or multi-line, optionally with a markdown editor, or a fixed choice from a list of values.',
        fields: [
            ...leadingFields,
            { key: 'defaultValue', label: 'Default value', kind: 'text' },
            { key: 'enumValues', label: 'Choice of values', kind: 'values', placeholder: 'One per line: id or id: label' },
            { key: 'multiline', label: 'Multiline', kind: 'flag', group: 'specific' },
            { key: 'markdown', label: 'Markdown', kind: 'flag', group: 'specific' },
            { key: 'previewAsTag', label: 'Show as tag', kind: 'flag' },
            clearable,
            ...trailingFields,
        ],
    },
    number: {
        description: 'A number.',
        fields: [...leadingFields, { key: 'defaultValue', label: 'Default value', kind: 'number' }, clearable, ...trailingFields],
    },
    boolean: {
        description: 'A yes/no value, shown as a toggle switch.',
        fields: [...leadingFields, { key: 'defaultValue', label: 'On by default', kind: 'flag' }, ...trailingFields],
    },
    date: {
        description:
            'A date, or a date with time. It can be set automatically when the entry is created or updated, e.g. for created and updated timestamps.',
        fields: [
            ...leadingFields,
            {
                key: 'mode',
                label: 'Mode',
                kind: 'choice',
                options: [
                    { label: 'default', value: undefined },
                    { label: 'date', value: 'date' },
                    { label: 'date and time', value: 'date_time' },
                ],
            },
            {
                key: 'autoValue',
                label: 'Set automatically',
                kind: 'choice',
                options: [
                    { label: 'no', value: undefined },
                    { label: 'on create', value: 'on_create' },
                    { label: 'on update', value: 'on_update' },
                ],
            },
            clearable,
            ...trailingFields,
        ],
    },
    url: {
        description: 'A web address, stored as text. Shown as a link, or as a preview of an image, video or audio.',
        fields: [
            ...leadingFields,
            { key: 'defaultValue', label: 'Default value', kind: 'text' },
            {
                key: 'url',
                label: 'Shown as',
                kind: 'choice',
                options: [
                    { label: 'link', value: true },
                    { label: 'image', value: 'image' },
                    { label: 'video', value: 'video' },
                    { label: 'audio', value: 'audio' },
                    { label: 'file', value: 'file' },
                ],
            },
            { key: 'email', label: 'Email address', kind: 'flag' },
            ...trailingFields,
        ],
    },
    file: {
        description:
            'A file in Cloud Storage, chosen in the media browser. Stores its path, or its download URL if "Store URL" is set.',
        fields: [
            ...leadingFields,
            { key: 'storage.storagePath', label: 'Storage path', kind: 'text', required: true, placeholder: 'e.g. images', group: 'specific' },
            { key: 'storage.fileName', label: 'File name', kind: 'text', placeholder: 'e.g. {file}', group: 'specific' },
            { key: 'storage.acceptedFiles', label: 'Accepted files', kind: 'list', placeholder: 'e.g. image/*, application/pdf', group: 'specific' },
            { key: 'storage.maxSize', label: 'Maximum size (bytes)', kind: 'number', group: 'specific' },
            {
                key: 'preview',
                label: 'Preview',
                kind: 'choice',
                group: 'specific',
                options: [
                    { label: 'none', value: undefined },
                    { label: 'image', value: 'image' },
                    { label: 'video', value: 'video' },
                    { label: 'audio', value: 'audio' },
                    { label: 'file', value: 'file' },
                ],
            },
            { key: 'storage.storeUrl', label: 'Store URL', kind: 'flag' },
            ...trailingFields,
        ],
    },
    reference: {
        description: 'A link to a document of another collection.',
        fields: [
            ...leadingFields,
            { key: 'path', label: 'Collection path', kind: 'text', placeholder: 'e.g. authors', group: 'specific' },
            { key: 'previewProperties', label: 'Preview properties', kind: 'list', placeholder: 'e.g. name, avatar', group: 'specific' },
            ...trailingFields,
        ],
    },
    array: {
        description: 'A list of values that all have the same type. For different types in one list use set.',
        fields: [
            ...leadingFields,
            { key: 'of.dataType', label: 'Item type', kind: 'choice', options: itemTypes, group: 'specific' },
            {
                key: 'of.storage.storagePath',
                label: 'Storage path of the files',
                kind: 'text',
                required: true,
                placeholder: 'e.g. images',
                group: 'specific',
                when: { key: 'of.dataType', value: 'file' },
            },
            expanded,
            ...trailingFields,
        ],
        shell: [
            { path: 'of.properties', when: { key: 'of.dataType', value: 'map' } },
            { path: 'of.oneOf.properties', when: { key: 'of.dataType', value: 'set' } },
        ],
    },
    map: {
        description: 'A nested object with its own, fixed properties. For arbitrary keys use dict.',
        fields: [
            ...leadingFields,
            { key: 'spreadChildren', label: 'Children as columns', kind: 'flag' },
            { key: 'pickOnlySomeKeys', label: 'Pick only some keys', kind: 'flag' },
            expanded,
            ...trailingFields,
        ],
        shell: [{ path: 'properties' }],
    },
    dict: {
        description: 'Key-value pairs with arbitrary keys, shown as a table. Unlike a map, it has no fixed properties.',
        fields: [
            ...leadingFields,
            { key: 'keyValue', label: 'Column names', kind: 'list', placeholder: 'Comma separated, empty for one value per key', group: 'specific' },
            expanded,
            ...trailingFields,
        ],
        fixed: { dataType: 'map', keyValue: true },
    },
    set: {
        description:
            'A list of typed blocks. Every entry has a type and a value, so different kinds of content can be mixed in any order, e.g. text and images in a blog post.',
        fields: [
            ...leadingFields,
            { key: 'oneOf.typeField', label: 'Name of the type field', kind: 'text', placeholder: 'type', group: 'specific' },
            { key: 'oneOf.valueField', label: 'Name of the value field', kind: 'text', placeholder: 'value', group: 'specific' },
            expanded,
            ...trailingFields,
        ],
        shell: [{ path: 'oneOf.properties' }],
    },
};

/**
 * What the type menu offers. A group with several types is one entry, the dialog then has a select for the data type.
 * Only types without child properties belong into such a group, a switch would have to move or drop the children.
 */
export const typeGroups: { label: string; types: SnippetDataType[] }[] = [
    { label: 'basic', types: ['number', 'boolean', 'date'] },
    { label: 'string', types: ['string'] }, // has `enumValues`, too complex to be switched
    { label: 'url', types: ['url'] },
    { label: 'file', types: ['file'] },
    { label: 'reference', types: ['reference'] },
    { label: 'array', types: ['array'] },
    { label: 'map', types: ['map'] },
    { label: 'dict', types: ['dict'] },
    { label: 'set', types: ['set'] },
];

/** The data types the dialog may switch between for a property of `dataType` (only itself for most). */
export const switchableTypes = (dataType: SnippetDataType) =>
    typeGroups.find((group) => group.types.includes(dataType))?.types ?? [dataType];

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
export function prune<T extends Record<string, any>>(node: T): T {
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

/**
 * A new property of the data type. The keys are created in the order they are written to YAML, the empty ones are
 * removed by `prune`. A setting that is not there has its default, so a flag is never written for its default.
 */
export function newProperty(dataType: SnippetDataType, siblings: PropertyRecord): Record<string, any> {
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
            // the item is added like a child of a map, see `of`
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
export const formatValues = (values: Array<{ id?: unknown; label?: unknown }> | undefined) =>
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

/** Text and range for `EditorHandle.insert` of a new property. Without `key` it is the item of an array: the settings go below `of:`. */
export const createEntryInsert = (level: TargetLevel, key: string | undefined, property: Record<string, any>) => {
    const pruned = prune(structuredClone(property));
    return insertLines(level, key === undefined ? dumpLines(pruned) : dumpEntry(key, pruned));
};

/** Text for the range of an existing entry (`PropertyEntry.range`), `property` is the edited copy of it. */
export const createEntryUpdate = (level: TargetLevel, key: string, property: Record<string, any>) =>
    updateLines(level, dumpEntry(key, prune(structuredClone(property))));

/** Creates the YAML text of a new property and finds out where it goes. */
export function createPropertySnippets() {
    const rawOf = (value: SnippetChoice['value']) => (value === undefined ? '' : String(value));
    const defaultChecked = (field: SnippetField) => field.checked ?? false;

    const parseValue = (field: SnippetField, raw: string | undefined) => {
        const text = (raw ?? '').trim();
        switch (field.kind) {
            case 'flag': {
                const checked = raw === undefined ? defaultChecked(field) : raw === 'true';
                return checked === defaultChecked(field) ? undefined : checked;
            }
            case 'number': {
                const number = text ? Number(text) : NaN;
                return Number.isFinite(number) ? number : undefined;
            }
            case 'choice':
                return text ? field.options?.find((option) => rawOf(option.value) === text)?.value : undefined;
            case 'list': {
                const items = text.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
                return items.length ? items : undefined;
            }
            case 'values': {
                const entries = text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
                    const colon = line.indexOf(':');
                    const id = (colon < 0 ? line : line.slice(0, colon)).trim();
                    return { id, label: (colon < 0 ? '' : line.slice(colon + 1).trim()) || id };
                });
                return entries.length ? entries : undefined;
            }
            default:
                return text || undefined;
        }
    };

    const assign = (target: Record<string, any>, path: string, value: unknown) => {
        const keys = path.split('.');
        const last = keys.pop()!;
        const parent = keys.reduce((node, key) => (node[key] ??= {}), target);
        parent[last] = value;
    };

    const getAt = (source: Record<string, any>, path: string) =>
        path.split('.').reduce<any>((node, key) => (node && typeof node === 'object' ? node[key] : undefined), source);

    /** Removes the value at `path` and the objects that become empty by it. */
    const unassign = (target: Record<string, any>, path: string) => {
        const keys = path.split('.');
        const chain = [target];
        for (const key of keys.slice(0, -1)) {
            const next = chain[chain.length - 1]?.[key];
            if (!next || typeof next !== 'object') {
                return;
            }
            chain.push(next);
        }
        delete chain[chain.length - 1][keys[keys.length - 1]];
        for (let i = chain.length - 1; i > 0; i--) {
            if (Object.keys(chain[i]).length) {
                break;
            }
            delete chain[i - 1][keys[i - 1]];
        }
    };

    /** Properties of the mapping at `path` in the YAML `text`, `undefined` if the text is not valid YAML. */
    function readSiblings(text: string, path: string[]): PropertyRecord | undefined {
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

    /** Values the form starts with (raw form input, so all strings): the next `order` and the first required choice. */
    function initialValues(dataType: SnippetDataType, siblings: PropertyRecord) {
        const orders = Object.values(siblings)
            .map((property) => property?.order)
            .filter((order): order is number => typeof order === 'number');
        const values: Record<string, string> = {};
        if (orders.length) {
            values.order = String(Math.max(...orders) + 1);
        }
        for (const field of propertyTypes[dataType].fields) {
            const options = field.kind === 'choice' ? field.options : undefined;
            if (options?.length && options.every((option) => option.value !== undefined)) {
                values[field.key] = rawOf(options[0].value);
            }
        }
        return values;
    }

    /** False for a field that depends on another field with a different value. */
    function isShown(field: SnippetField, values: Record<string, string>) {
        return !field.when || (values[field.when.key] ?? '') === field.when.value;
    }

    /** Section of the form a field belongs to. */
    function groupOf(field: SnippetField) {
        return field.group ?? (field.kind === 'flag' ? 'advanced' : 'general');
    }

    /** State of the checkbox of a `flag` field. */
    function isChecked(field: SnippetField, values: Record<string, string>) {
        const raw = values[field.key];
        return raw === undefined ? defaultChecked(field) : raw === 'true';
    }

    /** Error message for a key that cannot be used, `undefined` if it is fine. */
    function checkKey(key: string, siblings: PropertyRecord) {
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
    function describeTarget(level: TargetLevel) {
        const names: string[] = [];
        for (let i = 0; i < level.path.length; ) {
            names.push(level.path[i++]);
            while (level.path[i] === 'of') {
                i++;
            }
            i += level.path[i] === 'oneOf' ? 2 : level.path[i] === 'properties' ? 1 : 0;
        }
        return names;
    }

    /**
     * Writes the form values over `property`. The fields of the type (and of `previous`, if the data type was changed)
     * are removed first, everything else stays.
     */
    function applyValues(
        property: Record<string, any>,
        dataType: SnippetDataType,
        values: Record<string, string>,
        previous?: SnippetDataType,
    ) {
        const type = propertyTypes[dataType];
        for (const field of [...(previous ? propertyTypes[previous].fields : []), ...type.fields]) {
            unassign(property, field.key);
        }
        Object.assign(property, { dataType, ...type.fixed });
        for (const field of type.fields.filter((field) => isShown(field, values))) {
            const value = parseValue(field, values[field.key]);
            if (value !== undefined) {
                assign(property, field.key, value);
            }
        }
        for (const { path, when } of type.shell ?? []) {
            if ((!when || (values[when.key] ?? '') === when.value) && getAt(property, path) === undefined) {
                assign(property, path, null);
            }
        }
        return property;
    }

    /** Text and range for `EditorHandle.insert`. Empty form values are left out. */
    function createInsert(
        level: TargetLevel,
        key: string,
        dataType: SnippetDataType,
        values: Record<string, string>,
    ) {
        return insertLines(level, dumpEntry(key, applyValues({}, dataType, values)));
    }

    /** Form values after the data type was changed: what both types have in common stays, the rest starts fresh. */
    function switchType(values: Record<string, string>, from: SnippetDataType, to: SnippetDataType, siblings: PropertyRecord) {
        const kept = propertyTypes[to].fields.filter((field) => {
            const before = propertyTypes[from].fields.find((other) => other.key === field.key);
            return before?.kind === field.kind && field.kind !== 'choice' && values[field.key] !== undefined;
        });
        return { ...initialValues(to, siblings), ...Object.fromEntries(kept.map((field) => [field.key, values[field.key]])) };
    }

    /** The data type the dialog offers for an existing property, `undefined` if it has none. */
    function detectType(property: unknown): SnippetDataType | undefined {
        const { dataType, keyValue } = (property ?? {}) as Record<string, unknown>;
        // `keyValue` is true or the list of column names
        if (dataType === 'map' && (keyValue === true || Array.isArray(keyValue))) {
            return 'dict';
        }
        return typeof dataType === 'string' && Object.hasOwn(propertyTypes, dataType) ? (dataType as SnippetDataType) : undefined;
    }

    /** Form values of an existing property, the reverse of what `createInsert` writes. */
    function toFormValues(dataType: SnippetDataType, property: Record<string, any>) {
        const values: Record<string, string> = {};
        for (const field of propertyTypes[dataType].fields) {
            const value = getAt(property, field.key);
            if (value === undefined || value === null) {
                continue;
            }
            switch (field.kind) {
                case 'list':
                    // a list field can hold `true` (see `fixed`), which has no text
                    if (Array.isArray(value)) {
                        values[field.key] = value.join(', ');
                    }
                    break;
                case 'values':
                    values[field.key] = Array.isArray(value)
                        ? value
                              .map((entry) => (entry?.label && entry.label !== entry.id ? `${entry.id}: ${entry.label}` : entry?.id))
                              .filter(Boolean)
                              .join('\n')
                        : '';
                    break;
                default:
                    values[field.key] = String(value);
            }
        }
        return values;
    }

    /**
     * Text for the range of an existing entry (`PropertyEntry.range`). Settings the form has no field for, like the
     * child properties, stay as they are. Comments inside the entry are lost.
     */
    function createUpdate(
        level: TargetLevel,
        oldKey: string,
        newKey: string,
        dataType: SnippetDataType,
        values: Record<string, string>,
        property: Record<string, any>,
        previous: SnippetDataType = dataType,
    ) {
        const updated = applyValues(structuredClone(property), dataType, values, previous);
        return updateLines(level, dumpEntry(newKey || oldKey, updated));
    }

    return { readSiblings, initialValues, isShown, groupOf, isChecked, checkKey, describeTarget, createInsert, detectType, toFormValues, switchType, createUpdate };
}

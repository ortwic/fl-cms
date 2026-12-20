import yaml from 'js-yaml';
import type { PropertyRecord } from '../packages/firecms_core/types/properties.simple';
import type { TargetLevel } from '../directives/schemaEditor';

/** Data types the dialog can create. More follow with the container types (see docs/schema/property-snippets.md). */
export type SnippetDataType = 'string' | 'number' | 'boolean' | 'date' | 'url';

type Choice = { label: string; value: string | boolean | undefined };

export type SnippetField = {
    key: string;
    label: string;
    kind: 'text' | 'number' | 'choice';
    /** Only for `choice`. `value: undefined` writes nothing. */
    options?: Choice[];
};

export type SnippetType = {
    /** General description of the data type, shown in the dialog. */
    description: string;
    fields: SnippetField[];
};

const flag: Choice[] = [
    { label: 'default', value: undefined },
    { label: 'yes', value: true },
    { label: 'no', value: false },
];

const leadingFields: SnippetField[] = [
    { key: 'name', label: 'Name', kind: 'text' },
    { key: 'order', label: 'Order', kind: 'number' },
    { key: 'description', label: 'Description', kind: 'text' },
];

const trailingFields: SnippetField[] = [
    { key: 'readOnly', label: 'Read only', kind: 'choice', options: flag },
    { key: 'editable', label: 'Editable', kind: 'choice', options: flag },
    { key: 'columnWidth', label: 'Column width (px)', kind: 'number' },
    { key: 'hideFromCollection', label: 'Hide from table', kind: 'choice', options: flag },
];

const clearable: SnippetField = { key: 'clearable', label: 'Clearable', kind: 'choice', options: flag };

/** Fields of the data types, see `properties.simple.ts`. Removing a field from the dialog is removing its line here. */
export const propertyTypes: Record<SnippetDataType, SnippetType> = {
    string: {
        description:
            'Text. Single line or multi-line, optionally with a markdown editor, or a fixed choice from a list of values.',
        fields: [
            ...leadingFields,
            { key: 'defaultValue', label: 'Default value', kind: 'text' },
            { key: 'multiline', label: 'Multiline', kind: 'choice', options: flag },
            { key: 'markdown', label: 'Markdown', kind: 'choice', options: flag },
            { key: 'previewAsTag', label: 'Show as tag', kind: 'choice', options: flag },
            clearable,
            ...trailingFields,
        ],
    },
    number: {
        description: 'A number.',
        fields: [
            ...leadingFields,
            { key: 'defaultValue', label: 'Default value', kind: 'number' },
            clearable,
            ...trailingFields,
        ],
    },
    boolean: {
        description: 'A yes/no value, shown as a toggle switch.',
        fields: [
            ...leadingFields,
            {
                key: 'defaultValue',
                label: 'Default value',
                kind: 'choice',
                options: [
                    { label: 'none', value: undefined },
                    { label: 'yes', value: true },
                    { label: 'no', value: false },
                ],
            },
            ...trailingFields,
        ],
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
        description:
            'A web address, stored as text. Shown as a link, or as a preview of an image, video or audio.',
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
            { key: 'email', label: 'Email address', kind: 'choice', options: flag },
            ...trailingFields,
        ],
    },
};

/** Creates the YAML text of a new property and finds out where it goes. */
export function createPropertySnippets() {
    const rawOf = (value: Choice['value']) => (value === undefined ? '' : String(value));

    const parseValue = (field: SnippetField, raw: string) => {
        const text = raw.trim();
        if (!text) {
            return undefined;
        }
        if (field.kind === 'number') {
            const number = Number(text);
            return Number.isFinite(number) ? number : undefined;
        }
        if (field.kind === 'choice') {
            return field.options?.find((option) => rawOf(option.value) === text)?.value;
        }
        return text;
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

    /** Values the form starts with (raw form input, so all strings): the next `order` and the required choices. */
    function initialValues(dataType: SnippetDataType, siblings: PropertyRecord) {
        const orders = Object.values(siblings)
            .map((property) => property?.order)
            .filter((order): order is number => typeof order === 'number');
        const values: Record<string, string> = {};
        if (orders.length) {
            values.order = String(Math.max(...orders) + 1);
        }
        if (dataType === 'url') {
            values.url = 'true';
        }
        return values;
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

    /** Where the property is added, e.g. `content.oneOf.properties`. */
    function describeTarget(level: TargetLevel) {
        return level.path.length ? level.path.join('.') : 'collection';
    }

    /** Text and range for `EditorHandle.insert`. Empty form values are left out. */
    function createInsert(
        level: TargetLevel,
        key: string,
        dataType: SnippetDataType,
        values: Record<string, string>,
    ) {
        const property: Record<string, unknown> = { dataType };
        for (const field of propertyTypes[dataType].fields) {
            const value = parseValue(field, values[field.key] ?? '');
            if (value !== undefined) {
                property[field.key] = value;
            }
        }
        const lines = yaml
            .dump({ [key.trim()]: property }, { lineWidth: -1 })
            .trimEnd()
            .split('\n')
            .map((line) => level.indent + line)
            .join('\n');

        const onRoot = level.empty && !level.path.length;
        return { text: onRoot ? lines : `\n${lines}`, range: level.range };
    }

    return { readSiblings, initialValues, checkKey, describeTarget, createInsert };
}

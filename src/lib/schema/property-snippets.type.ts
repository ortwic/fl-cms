/** Types of the property dialog: what it can create and how its form is described (see `property-snippets.ts`). */

/** Data types the dialog can create (`geopoint` is not supported by the app, see `properties.simple.ts`). */
export type SnippetDataType =
    | 'string'
    | 'number'
    | 'boolean'
    | 'date'
    | 'url'
    | 'file'
    | 'reference'
    | 'array'
    | 'map'
    | 'dict'
    | 'set';

export type SnippetChoice = { label: string; value: string | boolean | undefined };

export type SnippetField = {
    /** Key in the property. A dot writes a nested value, e.g. `storage.storagePath`. */
    key: string;
    label: string;
    /**
     * - `text`, `number`: one input
     * - `choice`: one of `options`
     * - `flag`: checkbox, written only if it differs from `checked`
     * - `list`: comma separated values, written as a list
     * - `values`: one `id` or `id: label` per line, written as `enumValues`
     * - `longtext`: like `text`, but a text area
     */
    kind: 'text' | 'longtext' | 'number' | 'choice' | 'flag' | 'list' | 'values';
    /** Only for `choice`. `value: undefined` writes nothing. */
    options?: SnippetChoice[];
    required?: boolean;
    /** Only for `flag`: state of the checkbox if the user does not touch it, the app's default. Default `false`. */
    checked?: boolean;
    placeholder?: string;
    /** Shown (and written) only while another field of the form has this value. */
    when?: { key: string; value: string };
    /**
     * Section of the form. Default: `general`, but `advanced` for checkboxes. `specific` is for the settings of the
     * complex types and is only shown if a type has some.
     */
    group?: 'general' | 'specific' | 'advanced';
};

export type SnippetType = {
    /** General description of the data type, shown in the dialog. */
    description: string;
    fields: SnippetField[];
    /** Written if the fields do not set it, for a type that is another type with a setting (`dict` is a `map`). */
    fixed?: Record<string, unknown>;
    /** Empty containers that are written after the fields, so their content follows below. */
    shell?: { path: string; when?: SnippetField['when'] }[];
};

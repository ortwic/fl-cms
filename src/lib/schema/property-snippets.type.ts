import type { PropertyRecord } from '../packages/firecms_core/types/properties.simple';

/** Data types the property dialog can create (`geopoint` is not supported by the app, see `properties.simple.ts`). */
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

/** An entry of the type menu: one data type, or a group of types the dialog can switch between. */
export type TypeGroup = { label: string; types: SnippetDataType[] };

/** An existing property that the dialog edits: its key and its settings as they are now. */
export type EditedProperty = { key: string; property: Record<string, any> };

/** What the property dialog shows and what its buttons do. */
export type PropertyDialog = {
    dataType: SnippetDataType;
    /** Names of the properties above the target level. */
    breadcrumb: string[];
    /** Properties on the level the property goes to, left out for the item of an array: it has no key of its own. */
    siblings?: PropertyRecord;
    /** Set when an existing property is edited. */
    existing?: EditedProperty;
    save(key: string, property: Record<string, any>): void;
    /** Only an existing property can be removed. */
    remove?(): void;
};

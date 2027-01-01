import type { AnyProperty, ArrayProperty, UrlProperty, MapProperty, StringProperty, FileProperty, PreviewType, DataType, BlockSetProperty } from '../packages/firecms_core/types/properties.simple';
import { DocumentReference, GeoPoint } from 'firebase/firestore';
import { DateTime } from 'luxon';
import { timestampToIsoDate } from '../services/project/firestore.helper';

/** What a property of the schema is, and which input its value gets. */

export function isFileType(property: AnyProperty, preview?: PreviewType): property is FileProperty {
    const prop = property as FileProperty;
    return prop && prop?.storage !== undefined && prop?.preview === preview;
}

export function isMarkdown(property: AnyProperty): property is StringProperty {
    const prop = property as StringProperty;
    return prop && prop.markdown === true;
}

export function isUrlProperty(property: AnyProperty, type?: PreviewType): property is UrlProperty {
    const prop = property as UrlProperty;
    return type ? prop?.url === type : prop?.dataType === 'url' || prop?.url !== undefined;
}

export function isArrayProperty(property: AnyProperty, type?: DataType): property is ArrayProperty {
    const prop = property as ArrayProperty;
    if (property.dataType === 'array') {
        return type ? prop?.of?.dataType === type : !!prop?.of;
    }
    return false;
}

export const isMapProperty = (prop?: AnyProperty): prop is MapProperty => prop?.dataType === "map";

export const isBlockSetProperty = (prop?: AnyProperty): prop is BlockSetProperty => prop?.dataType === "set" 
    // backward compatibility to FireCMS
    || prop?.dataType === "array" && (prop as any)?.oneOf !== undefined;

/** Texts and numbers without an order are a bag of tags, fixed choices and long texts need their own inputs. */
function isTagList(property: AnyProperty, value: unknown): boolean {
    const item = isArrayProperty(property) && !property.sortable ? property.of as any : undefined;
    return ['string', 'number'].includes(item?.dataType)
        && !item.enumValues
        && !isLongText(item)
        && (value === null || value === undefined || Array.isArray(value));
}

type Matcher = (property: AnyProperty, value: unknown) => boolean;

/** The format of a `datetime-local` input, it has no time zone. */
const DATE_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm";

const isText = (value: unknown) => typeof value === 'string';

/** Which values a data type takes. A type without an entry takes every value. */
const valueChecks: Partial<Record<string, (value: unknown) => boolean>> = {
    map: (value) => typeof value === 'object' && !Array.isArray(value),
    array: Array.isArray,
    set: Array.isArray,
    number: (value) => typeof value === 'number' || isText(value),
    boolean: (value) => typeof value === 'boolean' || isText(value),
    string: isText,
    url: isText,
};

/** One entry per kind of input, the first match wins. A missing value fits every type. */
const matchers = {
    mismatch: (property, value) =>
        value !== null && value !== undefined && valueChecks[property.dataType]?.(value) === false,
    keyValue: (property) => property.dataType === 'map' && !!property.keyValue,
    map: (property) => property.dataType === 'map',
    tags: isTagList,
    list: (property, value) => isArrayProperty(property) || isBlockSetProperty(property) || Array.isArray(value),
    markdown: (property) => property.dataType === 'string' && property.markdown === true,
    image: (property) => isFileType(property, 'image'),
    file: (property, value) =>
        (property as FileProperty).storage !== undefined && (value === null || value === undefined || isText(value)),
    choice: (property) => ['string', 'number'].includes(property.dataType)
        && (property as any).enumValues !== undefined,
    checkbox: (property) => property.dataType === 'boolean',
    url: (property) => isUrlProperty(property),
    geopoint: (property, value) =>
        property.dataType === 'geopoint' && (value === null || value === undefined || value instanceof GeoPoint),
    reference: (property, value) => property.dataType === 'reference'
        && (value === null || value === undefined || value instanceof DocumentReference),
    text: (property, value) =>
        property.dataType === 'string' || (['file', 'reference'].includes(property.dataType) && isText(value)),
    number: (property) => property.dataType === 'number',
    date: (property) => property.dataType === 'date',
} satisfies Record<string, Matcher>;

/** `json` is the editor for types without an input of their own. */
export type InputKind = keyof typeof matchers | 'json';

/** The input a value gets, decided by the schema. */
export function inputKind(property: AnyProperty, value: unknown): InputKind {
    const kinds = Object.keys(matchers) as (keyof typeof matchers)[];
    return kinds.find((kind) => matchers[kind](property, value)) ?? 'json';
}

/** A stored date in the local time of the user. */
export function toDateInputValue(value: unknown, name: string) {
    let inputValue: string | undefined;
    try {
        const iso = value instanceof Date ? value.toISOString() : timestampToIsoDate(value);
        const date = DateTime.fromISO(String(iso));
        inputValue = date.isValid ? date.toFormat(DATE_INPUT_FORMAT) : undefined;
    } catch (error: any) {
        console.warn(`error parsing timestamp for field '${name}'`, error.message);
    }
    return inputValue;
}

/** A map with fields of its own, unlike a key-value map which is shown as a table. */
export function isFieldMap(property: AnyProperty | undefined): boolean {
    return isMapProperty(property) && !property.keyValue;
}

// an input reports text, the stored value keeps the type of the property; a cleared field is `null`
export const toStoredNumber = (text: string) => text === '' ? null : Number(text);

export const toStoredDate = (local: string) => local === '' ? null : new Date(local);

export const toStoredChoice = (property: AnyProperty, id: string) => property.dataType === 'number' ? Number(id) : id;

const compactKinds: InputKind[] = ['text', 'number', 'date', 'choice', 'checkbox', 'url', 'image', 'file', 'geopoint', 'reference'];

/** Running text, also somewhere within a map or list, needs the whole width. */
export function isLongText(property: AnyProperty | undefined): boolean {
    const item = property as any;
    const children: AnyProperty[] = Object.values(item?.properties ?? item?.oneOf?.properties ?? {});
    if (item?.of) {
        children.push(item.of);
    }
    return !!(item?.markdown || item?.multiline) || children.some(isLongText);
}

/** Whether a value fits into one column, e.g. long texts and nested values need the whole row. */
export function isCompactValue(property: AnyProperty, value: unknown): boolean {
    const isMultiline = property.dataType === 'string' && !!property.multiline;
    return !isMultiline && compactKinds.includes(inputKind(property, value));
}

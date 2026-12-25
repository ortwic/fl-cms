import type { AnyProperty } from '../../../packages/firecms_core/types/properties.simple';
import { isArrayProperty, isBlockSetProperty, isFileType, isUrlProperty } from '../../../utils/content.helper';
import { timestampToIsoDate } from '../../../stores/db/firestore.helper';

type Matcher = (property: AnyProperty, value: unknown) => boolean;

/** `yyyy-MM-ddTHH:mm`, the format of a `datetime-local` input. */
const dateInputLength = 16;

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
    list: (property, value) => isArrayProperty(property) || isBlockSetProperty(property) || Array.isArray(value),
    markdown: (property) => property.dataType === 'string' && property.markdown === true,
    image: (property) => isFileType(property, 'image'),
    choice: (property) => property.dataType === 'string' && property.enumValues !== undefined,
    checkbox: (property) => property.dataType === 'boolean',
    url: (property) => property.dataType === 'url' || isUrlProperty(property),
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

export function toDateInputValue(value: unknown, name: string) {
    let inputValue: string | undefined;
    try {
        inputValue = (timestampToIsoDate(value) as string | undefined)?.slice(0, dateInputLength);
    } catch (error: any) {
        console.warn(`error parsing timestamp for field '${name}'`, error.message);
    }
    return inputValue;
}

import type { DocumentReference } from 'firebase/firestore';
import { isPlainObject, toPreview } from './string.helper';
import { createGeoPoint, toDocumentPath } from './firestore-values';
import { showError } from '../stores/notification.store';
import type { Collection } from "../models/schema.type";
import type { AnyProperty, CMSType, EnumValueConfig, EnumValues } from "../packages/firecms_core/types/properties.simple";
import { HELPER_ID, type SectionType } from "../models/content.type";
import { isMapProperty, isBlockSetProperty } from "./property-type";

export function createDefault<T extends Record<string, unknown>>(collection: Pick<Collection, 'properties'> | null) {
    const obj: Record<string, unknown> = { };
    const props = Object.entries(collection?.properties as Record<string, AnyProperty> ?? []);
    props.forEach(([field, prop]) => {
        obj[field] = defaultValueByType(prop);
    });
    return obj as T;
}

const MAX_OPEN_ENTRIES = 8;

/** A container with many fields, rows or elements, which would push its neighbours out of sight. */
export function isLargeContainer(property: AnyProperty | undefined, value: unknown): boolean {
    const names = (item: unknown) => item && typeof item === 'object'
        ? Object.keys(item).filter((key) => key !== HELPER_ID)
        : [];
    const fields = (property as { properties?: object } | undefined)?.properties;
    return Math.max(names(fields).length, names(value).length) > MAX_OPEN_ENTRIES;
}

/** The values which every change of a document sets again. */
export function createUpdateValues(collection: Pick<Collection, 'properties'> | null): Record<string, Date> {
    const properties = Object.entries(collection?.properties as Record<string, AnyProperty> ?? {});
    return Object.fromEntries(properties
        .filter(([, property]) => property.dataType === 'date' && property.autoValue === 'on_update')
        .map(([field]) => [field, new Date()]));
}

export function defaultValueByType(property: AnyProperty): CMSType | null {
    if (property.defaultValue !== undefined && property.defaultValue !== null) {
        return property.defaultValue as CMSType;
    }
    switch (property.dataType) {
        case 'string':
        case 'file':
        case 'url':
            return '';
        case 'number':
            return 0;
        case 'date':
            return property.autoValue ? new Date() : null;
        case 'boolean':
            return false;
        case 'array':
        case 'set':
            return [];
        case 'map':
            return createDefault(property);
        default:
            return null;
    }
}

export const sortByOrder = (props: Record<string, AnyProperty>): [string, AnyProperty][] =>
    props && Object.entries(props).sort(([, a], [, b]) => (a.order ?? Infinity) - (b.order ?? Infinity)) || [];

/**
 * Returns a copy with every property map in the sequence of `order`, properties without `order` come last
 * in their given sequence. Nothing is added: without `order` the properties stay as they are.
 * Firestore does not keep the key order of maps, so the sequence has to be restored after loading.
 */
/** The texts of the properties marked with `showInPreview`. */
export function readDocumentTitle(properties: Collection['properties'], document: Record<string, unknown>): string {
    return Object.entries((properties ?? {}) as Record<string, { showInPreview?: boolean }>)
        .filter(([, property]) => property.showInPreview)
        .map(([key]) => document[key])
        .filter((value): value is string => typeof value === 'string')
        .map((value) => value.trim())
        .filter(Boolean)
        .join(', ');
}

/** The text which names a referenced document: its preview properties, without them the title of the document. */
export function readReferenceTitle(
    properties: Collection['properties'],
    previewProperties: string[] | undefined,
    document: Record<string, unknown>,
): string {
    return previewProperties?.length
        ? toPreview(previewProperties.map((key) => document[key]))
        : readDocumentTitle(properties, document);
}

export function sortPropertiesByOrder<T>(props: T): T {
    return Object.fromEntries(
        sortByOrder(props as Record<string, AnyProperty>).map(([key, prop]) => [key, sortNestedProperties(prop)]),
    ) as T;
}

/** Sorts the property map nested in a property (map, block set or array of one of them). */
function sortNestedProperties(property: AnyProperty): AnyProperty {
    if (isMapProperty(property) && property.properties) {
        return { ...property, properties: sortPropertiesByOrder(property.properties) } as AnyProperty;
    }
    if (isBlockSetProperty(property) && property.oneOf?.properties) {
        return { ...property, oneOf: { ...property.oneOf, properties: sortPropertiesByOrder(property.oneOf.properties) } };
    }
    const item = (property as { of?: AnyProperty } | null)?.of;
    return item && !Array.isArray(item) ? { ...property, of: sortNestedProperties(item) } as AnyProperty : property;
}

export function arrayPropertyToMapProperty<T extends AnyProperty>(
    property: AnyProperty, 
    typeGuard?: (prop: AnyProperty) => prop is T
): Record<string, T> {
    if (property && property.dataType === "set" && property.oneOf?.properties) {
        return Object.entries(property.oneOf.properties)
            .filter((t): t is [string, T] => typeGuard ? typeGuard(t[1]) : true)
            .reduce((acc, [field, prop]) => {
                acc[field] = prop;
                return acc;
            }, {} as Record<string, T>);
    }
    return {};
}

export const arrayToSectionMap = (array: SectionType[] | undefined): Record<string, CMSType | null> => 
    arrayToRecord(array?.filter(item => typeof item['value'] === 'string'), 'type', 'value');

export function arrayToRecord<
    T extends Record<K, string> & Record<V, T[V]>,
    K extends keyof T & string, 
    V extends keyof T & string
>(array: T[] | undefined, keyName: K, valName: V): Record<string, T[V]> {
    const result: Record<string, T[V]> = {};
    return array ? array.reduce((acc, { [keyName]: key, [valName]: value }: T) => {
        acc[key] = value;
        return acc;
    }, result) : result;
}

export function arrayToNestedRecord<T extends Record<K, string>, K extends keyof T & string>(
    array: T[] | undefined, 
    keyName: K, 
    columns: string[]
): Record<string, Record<string, string>> {
    if (!array) return {};
    
    return array.reduce((acc, row) => {
        const key = row[keyName];
        const record: Record<string, string> = {};
        
        columns.forEach(col => {
            record[col] = row[col as keyof T] as string;
        });
        
        acc[key] = record;
        return acc;
    }, {} as Record<string, Record<string, string>>);
}

export function objectToIterableArray(
    record: Record<string, string | Record<string, string>>, 
    columns: string[] | string, 
    keyName = 'key'
): Array<Record<string, unknown>> {
    return record ? Object.entries(record).reduce((acc, [key, value]) => {
        const row: Record<string, any> = { [keyName]: key };
        if (Array.isArray(columns) && typeof value === 'object') {
            columns.forEach(k => row[k] = value[k]);
        } else if (typeof columns === 'string') {
            row[columns] = value;
        } else {
            throw new Error('Column parameter does not match with record');
        }
        acc.push(row);
        return acc;
    }, [] as Array<Record<string, unknown>>) : [];
}

type CreateReference = (path: string) => DocumentReference | string;

/** An export writes dates, positions and references as plain values, this turns them back, following the schema. */
export function toImportedDocument<T extends object>(
    collection: Pick<Collection, 'properties'> | null,
    document: T,
    createReference: CreateReference = (path) => path,
): T {
    const properties = collection?.properties as Record<string, AnyProperty> | undefined;
    return toImportedMap(properties, document, createReference);
}

function toImportedMap<T extends object>(
    properties: Record<string, AnyProperty> | undefined,
    map: T,
    createReference: CreateReference,
): T {
    return Object.fromEntries(Object.entries(map)
        .map(([key, value]) => [key, toImportedValue(properties?.[key], value, createReference)])) as T;
}

function toImportedValue(property: any, value: unknown, createReference: CreateReference): unknown {
    let imported = value;
    if (property?.dataType === 'date' && typeof value === 'string' && value !== '') {
        imported = toImportedDate(value);
    } else if (property?.dataType === 'geopoint' && isPlainObject(value)) {
        imported = toImportedGeoPoint(value as { latitude?: unknown; longitude?: unknown });
    } else if (property?.dataType === 'reference' && typeof value === 'string' && toDocumentPath(value)) {
        imported = createReference(toDocumentPath(value)!);
    } else if (Array.isArray(value)) {
        imported = value.map((item) => property?.oneOf
            ? toImportedBlock(property.oneOf.properties, item, createReference)
            : toImportedValue(property?.of, item, createReference));
    } else if (property?.properties && isPlainObject(value)) {
        imported = toImportedMap(property.properties, value, createReference);
    }
    return imported;
}

function toImportedGeoPoint(value: { latitude?: unknown; longitude?: unknown }): unknown {
    const { latitude, longitude } = value;
    const isNumeric = typeof latitude === 'number' && typeof longitude === 'number';
    return (isNumeric && createGeoPoint(latitude, longitude)) || value;
}

function toImportedDate(text: string): Date | string {
    let imported: Date | string = text;
    if (Number.isNaN(Date.parse(text))) {
        showError(`'${text}' is not a date, it is imported as text.`);
    } else {
        imported = new Date(text);
    }
    return imported;
}

/** A block names the property of its value in `type`. */
function toImportedBlock(
    properties: Record<string, AnyProperty> | undefined,
    block: any,
    createReference: CreateReference,
): unknown {
    const valueProperty = { value: properties?.[block?.type] as AnyProperty };
    return isPlainObject(block) ? toImportedMap(valueProperty, block, createReference) : block;
}

/** Merges two objects, everything else is replaced: spreading a text would save its single characters. */
export function mergeObject<T>(old: T, value: T) {
    // only maps are merged, merging two dates would result in an empty object
    return isPlainObject(old) && isPlainObject(value) ? { ...old, ...value } as T : value;
}

/** The choices of `enumValues` in one form. Besides the forms of the type a list of plain values is allowed. */
export function toEnumEntries(values: EnumValues | (string | number)[] | undefined): EnumValueConfig[] {
    const entries: [string | number, unknown][] = Array.isArray(values)
        ? values.map((entry) => [typeof entry === 'object' ? entry.id : entry, entry])
        : Object.entries(values ?? {});
    return entries.map(([id, entry]) => {
        const label = typeof entry === 'object' ? (entry as EnumValueConfig)?.label : entry;
        return { id, label: String(label ?? id) };
    });
}

import type { Collection } from "../models/schema.type";
import type { AnyProperty, ArrayProperty, UrlProperty, MapProperty, StringProperty, FileProperty, PreviewType, DataType, BlockSetProperty, CMSType, EnumValueConfig, EnumValues } from "../packages/firecms_core/types/properties.simple";
import type { SectionType } from "../models/content.type";

export function createDefault<T extends Record<string, unknown>>(collection: Pick<Collection, 'properties'> | null) {
    const obj: Record<string, unknown> = { };
    const props = Object.entries(collection?.properties as Record<string, AnyProperty> ?? []);
    props.forEach(([field, prop]) => {
        obj[field] = defaultValueByType(prop);
    });
    return obj as T;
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

export const sortByOrder = (props: Record<string, AnyProperty>): [string, AnyProperty][] =>
    props && Object.entries(props).sort(([, a], [, b]) => (a.order ?? Infinity) - (b.order ?? Infinity)) || [];

/**
 * Returns a copy with every property map in the sequence of `order`, properties without `order` come last
 * in their given sequence. Nothing is added: without `order` the properties stay as they are.
 * Firestore does not keep the key order of maps, so the sequence has to be restored after loading.
 */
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

/** Merges two objects, everything else is replaced: spreading a text would save its single characters. */
export function mergeObject<T>(old: T, value: T) {
    const isObject = (item: unknown) => !!item && typeof item === 'object' && !Array.isArray(item);
    return isObject(old) && isObject(value) ? { ...old, ...value } : value;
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

import type { AnyProperty } from '../packages/firecms_core/types/properties.simple';
import { isBlockSetProperty, isMapProperty, sortByOrder } from '../utils/content.helper';
import { isPlainObject } from '../utils/object.helper';

type PropertyMap = Record<string, AnyProperty>;

/** Applies `fn` to the property map nested in a property (map, block set or array of one of them). */
function mapNested(property: AnyProperty, fn: (props: PropertyMap) => PropertyMap): AnyProperty {
    if (isMapProperty(property) && property.properties) {
        return { ...property, properties: fn(property.properties as PropertyMap) } as AnyProperty;
    }
    if (isBlockSetProperty(property) && property.oneOf?.properties) {
        return { ...property, oneOf: { ...property.oneOf, properties: fn(property.oneOf.properties as PropertyMap) } };
    }
    const item = (property as { of?: AnyProperty } | null)?.of;
    return item && !Array.isArray(item) ? { ...property, of: mapNested(item, fn) } as AnyProperty : property;
}

/**
 * Returns a copy with every property map in the sequence of `order`, properties without `order` come last.
 * Firestore does not keep the key order of maps, so the sequence has to be restored after loading.
 */
export function sortPropertiesByOrder<T>(props: T): T {
    // the editor can hand over anything the YAML contains, e.g. nothing or a scalar
    if (!isPlainObject(props)) {
        return props;
    }
    return Object.fromEntries(
        sortByOrder(props as PropertyMap).map(([key, prop]) => [key, mapNested(prop, sortPropertiesByOrder)]),
    ) as T;
}

/**
 * Returns a copy with `order` set to the position of each property in its map.
 * The sequence of the keys (e.g. the lines in the YAML editor) is the source of truth.
 */
export function assignPropertyOrder<T>(props: T): T {
    if (!isPlainObject(props)) {
        return props;
    }
    return Object.fromEntries(
        Object.entries(props as PropertyMap).map(([key, prop], index) => {
            const nested = mapNested(prop, assignPropertyOrder);
            return [key, isPlainObject(nested) ? { ...nested, order: index } : nested];
        }),
    ) as T;
}

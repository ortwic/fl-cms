import type { AnyProperty } from '../packages/firecms_core/types/properties.simple';
import { isBlockSetProperty, isMapProperty, sortByOrder } from '../utils/content.helper';
import { isPlainObject } from '../utils/object.helper';

type PropertyMap = Record<string, AnyProperty>;

/** Sorts the property map nested in a property (map, block set or array of one of them). */
function sortNested(property: AnyProperty): AnyProperty {
    if (isMapProperty(property) && property.properties) {
        return { ...property, properties: sortPropertiesByOrder(property.properties as PropertyMap) } as AnyProperty;
    }
    if (isBlockSetProperty(property) && property.oneOf?.properties) {
        const properties = sortPropertiesByOrder(property.oneOf.properties as PropertyMap);
        return { ...property, oneOf: { ...property.oneOf, properties } };
    }
    const item = (property as { of?: AnyProperty } | null)?.of;
    return item && !Array.isArray(item) ? { ...property, of: sortNested(item) } as AnyProperty : property;
}

/**
 * Returns a copy with every property map in the sequence of `order`, properties without `order` come last
 * in their given sequence. Nothing is added: without `order` the properties stay as they are.
 * Firestore does not keep the key order of maps, so the sequence has to be restored after loading.
 */
export function sortPropertiesByOrder<T>(props: T): T {
    // the editor can hand over anything the YAML contains, e.g. nothing or a scalar
    if (!isPlainObject(props)) {
        return props;
    }
    return Object.fromEntries(
        sortByOrder(props as PropertyMap).map(([key, prop]) => [key, sortNested(prop)]),
    ) as T;
}

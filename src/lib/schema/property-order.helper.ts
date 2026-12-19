import { sortByOrder } from '../utils/content.helper';

type PropertyMap = Record<string, any>;

const isRecord = (value: unknown): value is PropertyMap =>
    !!value && typeof value === 'object' && !Array.isArray(value);

/** Applies `fn` to the property maps nested in a property (`properties`, `oneOf.properties`, `of`). */
function mapNested(property: unknown, fn: (props: PropertyMap) => PropertyMap): unknown {
    if (!isRecord(property)) {
        return property;
    }
    const result = { ...property };
    if (isRecord(property.properties)) {
        result.properties = fn(property.properties);
    }
    if (isRecord(property.oneOf) && isRecord(property.oneOf.properties)) {
        result.oneOf = { ...property.oneOf, properties: fn(property.oneOf.properties) };
    }
    if (isRecord(property.of)) {
        result.of = mapNested(property.of, fn);
    }
    return result;
}

/**
 * Returns a copy with every property map in the sequence of `order`, properties without `order` come last.
 * Firestore does not keep the key order of maps, so the sequence has to be restored after loading.
 */
export function sortPropertiesByOrder<T>(props: T): T {
    if (!isRecord(props)) {
        return props;
    }
    return Object.fromEntries(
        sortByOrder(props).map(([key, prop]) => [key, mapNested(prop, sortPropertiesByOrder)]),
    ) as T;
}

/**
 * Returns a copy with `order` set to the position of each property in its map.
 * The sequence of the keys (e.g. the lines in the YAML editor) is the source of truth.
 */
export function assignPropertyOrder<T>(props: T): T {
    if (!isRecord(props)) {
        return props;
    }
    return Object.fromEntries(
        Object.entries(props).map(([key, prop], index) => {
            const nested = mapNested(prop, assignPropertyOrder);
            return [key, isRecord(nested) ? { ...nested, order: index } : nested];
        }),
    ) as T;
}

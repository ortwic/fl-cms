import { GeoPoint } from 'firebase/firestore';
import { describe, it, expect } from 'vitest';
import type { AnyProperty } from '../packages/firecms_core/types/properties.simple';
import { arrayToRecord, arrayToNestedRecord, objectToIterableArray, sortPropertiesByOrder, createUpdateValues, mergeObject, toImportedDocument, readReferenceTitle } from './content.helper';

describe('arrayToRecord', () => {
    it('should convert array to simple key-value record', () => {
        const input = [
            { key: 'name', value: 'John' },
            { key: 'age', value: '30' }
        ];
        
        const result = arrayToRecord(input, 'key', 'value');
        
        expect(result).toEqual({
            name: 'John',
            age: '30'
        });
    });

    it('should return empty object when array is undefined', () => {
        type TestRecord = { key: string; value: string };
        const result = arrayToRecord<TestRecord, 'key', 'value'>(undefined, 'key', 'value');
        
        expect(result).toEqual({});
    });

    it('should handle empty array', () => {
        const result = arrayToRecord([], 'key', 'value');
        
        expect(result).toEqual({});
    });

    it('should overwrite duplicate keys with last value', () => {
        const input = [
            { key: 'name', value: 'John' },
            { key: 'name', value: 'Jane' }
        ];
        
        const result = arrayToRecord(input, 'key', 'value');
        
        expect(result).toEqual({
            name: 'Jane'
        });
    });
});

describe('arrayToNestedRecord', () => {
    it('should convert array to nested multilingual record', () => {
        const input = [
            { key: 'feed', de: 'Blog', en: 'Blog' },
            { key: 'home', de: 'Start', en: 'Home' }
        ];
        
        const result = arrayToNestedRecord(input, 'key', ['de', 'en']);
        
        expect(result).toEqual({
            feed: { de: 'Blog', en: 'Blog' },
            home: { de: 'Start', en: 'Home' }
        });
    });

    it('should return empty object when array is undefined', () => {
        const result = arrayToNestedRecord<Record<'key', string>, 'key'>(undefined, 'key', ['de', 'en']);
        
        expect(result).toEqual({});
    });

    it('should handle empty array', () => {
        const result = arrayToNestedRecord([], 'key', ['de', 'en']);
        
        expect(result).toEqual({});
    });

    it('should handle single language column', () => {
        const input = [
            { key: 'title', de: 'Titel' }
        ];
        
        const result = arrayToNestedRecord(input, 'key', ['de']);
        
        expect(result).toEqual({
            title: { de: 'Titel' }
        });
    });

    it('should handle multiple language columns', () => {
        const input = [
            { key: 'greeting', de: 'Hallo', en: 'Hello', es: 'Hola', fr: 'Bonjour' }
        ];
        
        const result = arrayToNestedRecord(input, 'key', ['de', 'en', 'es', 'fr']);
        
        expect(result).toEqual({
            greeting: { de: 'Hallo', en: 'Hello', es: 'Hola', fr: 'Bonjour' }
        });
    });

    it('should overwrite duplicate keys with last value', () => {
        const input = [
            { key: 'name', de: 'Eins', en: 'One' },
            { key: 'name', de: 'Zwei', en: 'Two' }
        ];
        
        const result = arrayToNestedRecord(input, 'key', ['de', 'en']);
        
        expect(result).toEqual({
            name: { de: 'Zwei', en: 'Two' }
        });
    });
});

describe('objectToIterableArray', () => {
    describe('with multilingual records (columns as array)', () => {
        it('should convert nested record to flat array', () => {
            const input = {
                feed: { de: 'Blog', en: 'Blog' },
                home: { de: 'Start', en: 'Home' }
            };
            
            const result = objectToIterableArray(input, ['de', 'en'], 'key');
            
            expect(result).toEqual([
                { key: 'feed', de: 'Blog', en: 'Blog' },
                { key: 'home', de: 'Start', en: 'Home' }
            ]);
        });

        it('should use custom key name', () => {
            const input = {
                title: { de: 'Titel', en: 'Title' }
            };
            
            const result = objectToIterableArray(input, ['de', 'en'], 'id');
            
            expect(result).toEqual([
                { id: 'title', de: 'Titel', en: 'Title' }
            ]);
        });

        it('should handle single language', () => {
            const input = {
                greeting: { de: 'Hallo' }
            };
            
            const result = objectToIterableArray(input, ['de'], 'key');
            
            expect(result).toEqual([
                { key: 'greeting', de: 'Hallo' }
            ]);
        });
    });

    describe('with simple string records (columns as string)', () => {
        it('should convert simple record to array', () => {
            const input = {
                name: 'John',
                age: '30'
            };
            
            const result = objectToIterableArray(input, 'value', 'key');
            
            expect(result).toEqual([
                { key: 'name', value: 'John' },
                { key: 'age', value: '30' }
            ]);
        });

        it('should use custom column name', () => {
            const input = {
                title: 'Hello'
            };
            
            const result = objectToIterableArray(input, 'text', 'key');
            
            expect(result).toEqual([
                { key: 'title', text: 'Hello' }
            ]);
        });
    });

    describe('edge cases', () => {
        it('should return empty array for undefined record', () => {
            const result = objectToIterableArray(undefined as any, 'value', 'key');
            
            expect(result).toEqual([]);
        });

        it('should return empty array for null record', () => {
            const result = objectToIterableArray(null as any, 'value', 'key');
            
            expect(result).toEqual([]);
        });

        it('should handle empty record', () => {
            const result = objectToIterableArray({}, ['de', 'en'], 'key');
            
            expect(result).toEqual([]);
        });

        it('should throw error when columns array does not match object value type', () => {
            const input = {
                simple: 'value'
            };
            
            expect(() => {
                objectToIterableArray(input, ['de', 'en'], 'key');
            }).toThrow('Column parameter does not match with record');
        });
    });

    describe('round-trip conversion', () => {
        it('should maintain data integrity through conversion cycle (multilingual)', () => {
            const original = {
                feed: { de: 'Blog', en: 'Blog' },
                home: { de: 'Start', en: 'Home' }
            };
            
            const array = objectToIterableArray(original, ['de', 'en'], 'key');
            const result = arrayToNestedRecord(array as Record<'key', string>[], 'key', ['de', 'en']);
            
            expect(result).toEqual(original);
        });

        it('should maintain data integrity through conversion cycle (simple)', () => {
            const original = {
                name: 'John',
                age: '30'
            };
            
            const array = objectToIterableArray(original, 'value', 'key');
            const result = arrayToRecord(array as Record<'key' | 'value', string>[], 'key', 'value');
            
            expect(result).toEqual(original);
        });
    });
});

const prop = (order?: number) => ({ dataType: 'string', ...(order === undefined ? {} : { order }) }) as AnyProperty;
const keysOf = (props: unknown) => Object.keys(props as object);

describe('sortPropertiesByOrder()', () => {
    it('sorts by order and puts properties without order last', () => {
        const props = { zeta: prop(), alpha: prop(2), mu: prop(0), beta: prop(1) };

        expect(keysOf(sortPropertiesByOrder(props))).toEqual(['mu', 'beta', 'alpha', 'zeta']);
    });

    it('sorts the properties of nested maps', () => {
        const props = {
            box: { dataType: 'map', order: 0, properties: { second: prop(1), first: prop(0) } },
        } as Record<string, AnyProperty>;

        const sorted = sortPropertiesByOrder(props);

        expect(keysOf((sorted.box as any).properties)).toEqual(['first', 'second']);
    });

    it('sorts the properties of block sets and of arrays of maps', () => {
        const props = {
            blocks: { dataType: 'set', oneOf: { properties: { b2: prop(1), b1: prop(0) } } },
            rows: { dataType: 'array', of: { dataType: 'map', properties: { r2: prop(1), r1: prop(0) } } },
        } as Record<string, AnyProperty>;

        const sorted = sortPropertiesByOrder(props) as any;

        expect(keysOf(sorted.blocks.oneOf.properties)).toEqual(['b1', 'b2']);
        expect(keysOf(sorted.rows.of.properties)).toEqual(['r1', 'r2']);
    });

    it('adds no order to properties that have none', () => {
        const props = { b: prop(), a: prop() };

        expect(sortPropertiesByOrder(props)).toEqual({ b: prop(), a: prop() });
    });

    it('does not change the given object', () => {
        const props = { b: prop(1), a: prop(0) };

        sortPropertiesByOrder(props);

        expect(keysOf(props)).toEqual(['b', 'a']);
    });
});

describe('createUpdateValues', () => {
    it('sets a date only for properties which are updated on every change', () => {
        const properties = {
            changed: { dataType: 'date', autoValue: 'on_update' },
            created: { dataType: 'date', autoValue: 'on_create' },
            due: { dataType: 'date' },
            name: { dataType: 'string' },
        };

        const values = createUpdateValues({ properties } as never);

        expect(values).toEqual({ changed: expect.any(Date) });
    });

    it('returns nothing without a schema', () => {
        const values = createUpdateValues(null);

        expect(values).toEqual({});
    });
});

describe('mergeObject with dates', () => {
    it('replaces a date by the new one', () => {
        const next = new Date('2026-02-02');

        const merged = mergeObject(new Date('2026-01-01'), next);

        expect(merged).toBe(next);
    });
});

describe('toImportedDocument', () => {
    it('turns date texts back into dates, also in maps, lists and blocks', () => {
        const date = { dataType: 'date' };
        const properties = {
            due: date,
            name: { dataType: 'string' },
            meta: { dataType: 'map', properties: { at: date } },
            days: { dataType: 'array', of: date },
            content: { dataType: 'set', oneOf: { properties: { when: date } } },
        };
        const text = '2026-03-04T05:06:00.000Z';

        const document = toImportedDocument({ properties } as never, {
            due: text,
            name: text,
            meta: { at: text },
            days: [text, ''],
            content: [{ type: 'when', value: text }],
        });

        const imported = new Date(text);
        expect(document).toEqual({
            due: imported,
            name: text,
            meta: { at: imported },
            days: [imported, ''],
            content: [{ type: 'when', value: imported }],
        });
    });
});

describe('positions and references', () => {
    it('are restored from an import', () => {
        const properties = {
            place: { dataType: 'geopoint' },
            writers: { dataType: 'array', of: { dataType: 'reference' } },
        };
        const imported = { place: { latitude: 1, longitude: 2 }, writers: ['writers/ada', 'no path'] };

        const document = toImportedDocument({ properties } as never, imported, (path) => `ref:${path}`);

        expect(document).toEqual({ place: new GeoPoint(1, 2), writers: ['ref:writers/ada', 'no path'] });
    });

    it.each([
        ['preview properties', ['born'], '1815'],
        ['the document title', undefined, 'Ada'],
    ])('are named by %s', (_, previewProperties, expected) => {
        const properties = { name: { dataType: 'string', showInPreview: true } };

        const title = readReferenceTitle(properties as never, previewProperties, { name: 'Ada', born: 1815 });

        expect(title).toBe(expected);
    });
});

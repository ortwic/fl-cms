import { describe, it, expect, afterEach, vi } from 'vitest';
import { GeoPoint } from 'firebase/firestore';
import type { AnyProperty } from '../packages/firecms_core/types/properties.simple';
import { inputKind, isCompactValue, toDateInputValue } from './property-type';

describe('inputKind', () => {
    it.each([
        ['keyValue', { dataType: 'map', keyValue: true }, {}],
        ['map', { dataType: 'map', properties: {} }, {}],
        ['list', { dataType: 'array', of: { dataType: 'string' }, sortable: true }, []],
        ['list', { dataType: 'set', oneOf: { properties: {} } }, []],
        ['list', { dataType: 'reference' }, ['a']],
        ['markdown', { dataType: 'string', markdown: true }, 'a'],
        ['image', { dataType: 'string', preview: 'image', storage: { storagePath: 'x' } }, 'a'],
        ['choice', { dataType: 'string', enumValues: ['a'] }, 'a'],
        ['checkbox', { dataType: 'boolean' }, true],
        ['url', { dataType: 'string', url: true }, 'a'],
        ['text', { dataType: 'string' }, 'a'],
        ['reference', { dataType: 'reference' }, 'a'],
        ['number', { dataType: 'number' }, 1],
        ['date', { dataType: 'date' }, '2026-01-02'],
        ['json', { dataType: 'reference' }, {}],
        ['json', { dataType: 'geopoint' }, {}],
        ['geopoint', { dataType: 'geopoint' }, new GeoPoint(1, 2)],
        ['geopoint', { dataType: 'geopoint' }, null],
        ['reference', { dataType: 'reference' }, null],
    ])('chooses %s for %o', (expected, property, value) => {
        const kind = inputKind(property as AnyProperty, value);

        expect(kind).toBe(expected);
    });

    it.each([
        [{ dataType: 'map' }, 'a'],
        [{ dataType: 'map' }, []],
        [{ dataType: 'array', of: { dataType: 'string' } }, 'a'],
        [{ dataType: 'number' }, true],
        [{ dataType: 'boolean' }, 1],
        [{ dataType: 'string' }, 1],
    ])('reports a mismatch for %o with %o', (property, value) => {
        const kind = inputKind(property as AnyProperty, value);

        expect(kind).toBe('mismatch');
    });

    it.each([null, undefined])('takes %s as fitting', (value) => {
        const kind = inputKind({ dataType: 'map' } as AnyProperty, value);

        expect(kind).toBe('map');
    });
});

describe('toDateInputValue', () => {
    it('cuts an ISO date to minutes', () => {
        const inputValue = toDateInputValue('2026-01-02T10:11:12.000Z', 'published');

        expect(inputValue).toBe('2026-01-02T10:11');
    });

    it('converts a Firestore timestamp', () => {
        const inputValue = toDateInputValue({ seconds: 0, nanoseconds: 0 }, 'published');

        expect(inputValue).toBe('1970-01-01T00:00');
    });
});

describe('isCompactValue', () => {
    it.each([
        [true, { dataType: 'string' }, 'a'],
        [true, { dataType: 'number' }, 1],
        [true, { dataType: 'string', url: true }, 'a'],
        [false, { dataType: 'string', multiline: true }, 'a'],
        [false, { dataType: 'string', markdown: true }, 'a'],
        [false, { dataType: 'map', properties: {} }, {}],
        [false, { dataType: 'array', of: { dataType: 'string' }, sortable: true }, []],
    ])('is %s for %o', (expected, property, value) => {
        const compact = isCompactValue(property as AnyProperty, value);

        expect(compact).toBe(expected);
    });

    it('treats a text with storage as a file', () => {
        const property = { dataType: 'string', storage: { storagePath: 'x' } } as AnyProperty;

        expect(inputKind(property, 'docs/a.pdf')).toBe('file');
    });
});

describe('dates in local time', () => {
    afterEach(() => vi.unstubAllEnvs());

    it.each([
        ['an ISO text', '2026-01-02T10:11:00.000Z'],
        ['a date', new Date('2026-01-02T10:11:00.000Z')],
    ])('shows %s in the time zone of the user', (_, value) => {
        vi.stubEnv('TZ', 'Europe/Athens');

        const inputValue = toDateInputValue(value, 'published');

        expect(inputValue).toBe('2026-01-02T12:11');
    });
});

it('offers the choices of a number', () => {
    const kind = inputKind({ dataType: 'number', enumValues: [{ id: 1, label: 'one' }] } as AnyProperty, 1);

    expect(kind).toBe('choice');
});

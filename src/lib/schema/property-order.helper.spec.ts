import { describe, it, expect } from 'vitest';
import type { AnyProperty } from '../packages/firecms_core/types/properties.simple';
import { assignPropertyOrder, sortPropertiesByOrder } from './property-order.helper';

const text = (order?: number) => ({ dataType: 'string', ...(order === undefined ? {} : { order }) }) as AnyProperty;
const keys = (props: unknown) => Object.keys(props as object);
const orders = (props: unknown) => Object.entries(props as Record<string, AnyProperty>).map(([key, p]) => [key, p.order]);

describe('sortPropertiesByOrder()', () => {
    it('sorts by order and puts properties without order last', () => {
        const props = { zeta: text(), alpha: text(2), mu: text(0), beta: text(1) };

        expect(keys(sortPropertiesByOrder(props))).toEqual(['mu', 'beta', 'alpha', 'zeta']);
    });

    it('sorts the properties of nested maps', () => {
        const props = {
            box: { dataType: 'map', order: 0, properties: { second: text(1), first: text(0) } },
        } as Record<string, AnyProperty>;

        const sorted = sortPropertiesByOrder(props);

        expect(keys((sorted.box as any).properties)).toEqual(['first', 'second']);
    });

    it('sorts the properties of block sets and of arrays of maps', () => {
        const props = {
            blocks: { dataType: 'set', oneOf: { properties: { b2: text(1), b1: text(0) } } },
            rows: { dataType: 'array', of: { dataType: 'map', properties: { r2: text(1), r1: text(0) } } },
        } as Record<string, AnyProperty>;

        const sorted = sortPropertiesByOrder(props) as any;

        expect(keys(sorted.blocks.oneOf.properties)).toEqual(['b1', 'b2']);
        expect(keys(sorted.rows.of.properties)).toEqual(['r1', 'r2']);
    });

    it('does not change the given object', () => {
        const props = { b: text(1), a: text(0) };

        sortPropertiesByOrder(props);

        expect(keys(props)).toEqual(['b', 'a']);
    });

    it.each([undefined, null, 'scalar', 3, ['list']])('returns %j as it is', (value) => {
        expect(sortPropertiesByOrder(value)).toEqual(value);
    });
});

describe('assignPropertyOrder()', () => {
    it('sets order to the position in the map and keeps the sequence', () => {
        const props = { zeta: text(7), alpha: text(), mu: text(7) };

        const assigned = assignPropertyOrder(props);

        expect(orders(assigned)).toEqual([['zeta', 0], ['alpha', 1], ['mu', 2]]);
    });

    it('sets order in nested maps, block sets and arrays of maps', () => {
        const props = {
            box: { dataType: 'map', properties: { x: text(), y: text() } },
            blocks: { dataType: 'set', oneOf: { properties: { b1: text(), b2: text() } } },
            rows: { dataType: 'array', of: { dataType: 'map', properties: { r1: text(), r2: text() } } },
        } as Record<string, AnyProperty>;

        const assigned = assignPropertyOrder(props) as any;

        expect(orders(assigned.box.properties)).toEqual([['x', 0], ['y', 1]]);
        expect(orders(assigned.blocks.oneOf.properties)).toEqual([['b1', 0], ['b2', 1]]);
        expect(orders(assigned.rows.of.properties)).toEqual([['r1', 0], ['r2', 1]]);
    });

    it('does not change the given object', () => {
        const props = { a: text(5) };

        assignPropertyOrder(props);

        expect((props.a as AnyProperty).order).toBe(5);
    });

    it('keeps entries that are no objects, e.g. an empty line in the YAML', () => {
        const props = { empty: null, name: text() };

        expect(assignPropertyOrder(props)).toEqual({ empty: null, name: { dataType: 'string', order: 1 } });
    });

    it.each([undefined, null, 'scalar', 3, ['list']])('returns %j as it is', (value) => {
        expect(assignPropertyOrder(value)).toEqual(value);
    });
});

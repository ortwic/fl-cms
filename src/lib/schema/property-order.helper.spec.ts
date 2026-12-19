import { describe, it, expect } from 'vitest';
import type { AnyProperty } from '../packages/firecms_core/types/properties.simple';
import { sortPropertiesByOrder } from './property-order.helper';

const text = (order?: number) => ({ dataType: 'string', ...(order === undefined ? {} : { order }) }) as AnyProperty;
const keys = (props: unknown) => Object.keys(props as object);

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

    it('adds no order to properties that have none', () => {
        const props = { b: text(), a: text() };

        expect(sortPropertiesByOrder(props)).toEqual({ b: text(), a: text() });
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

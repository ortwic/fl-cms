import { describe, it, expect } from 'vitest';
import { createChronologicalId } from './id.helper';

describe('createChronologicalId()', () => {
    it('is short and valid for the document id input pattern', () => {
        const id = createChronologicalId(new Date('2026-12-15T17:37:00Z'));

        expect(id).toHaveLength(8);
        expect(id).toMatch(/^\w+$/);
    });

    it('differs for every millisecond', () => {
        const a = createChronologicalId(new Date('2026-12-15T17:37:00.000Z'));
        const b = createChronologicalId(new Date('2026-12-15T17:37:00.001Z'));

        expect(a).not.toBe(b);
    });

    it('sorts by creation time', () => {
        const dates = ['2024-02-29T23:59:59.999Z', '2026-12-15T17:37:00.000Z', '2026-12-15T17:37:00.001Z', '2050-01-01T00:00:00.000Z']
            .map(d => new Date(d));
        const ids = dates.map(d => createChronologicalId(d));

        expect([...ids].sort()).toEqual(ids);
    });

    it('uses the current time by default', () => {
        const before = createChronologicalId();
        const id = createChronologicalId();

        expect(id >= before).toBe(true);
    });
});

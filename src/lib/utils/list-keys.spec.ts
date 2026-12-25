import { describe, it, expect } from 'vitest';
import { createListKeys } from './list-keys';

function keysAfter(before: unknown[], after: unknown[]) {
    const listKeys = createListKeys();
    const keys = (items: unknown[]) => listKeys(items).map(({ key }) => key);
    return [keys(before), keys(after)];
}

describe('createListKeys', () => {
    it('keeps the key of an edited item', () => {
        const [before, after] = keysAfter(['a', 'b'], ['a', 'bc']);

        expect(after).toEqual(before);
    });

    it('moves the keys with their items', () => {
        const [[a, b, c], after] = keysAfter(['a', 'b', 'c'], ['c', 'a', 'b']);

        expect(after).toEqual([c, a, b]);
    });

    it('keeps the keys of the remaining items after a removal', () => {
        const [[a, , c], after] = keysAfter(['a', 'b', 'c'], ['a', 'c']);

        expect(after).toEqual([a, c]);
    });

    it('gives an inserted item a new key', () => {
        const [[a, b], after] = keysAfter(['a', 'b'], ['a', 'x', 'b']);

        expect([after[0], after[2]]).toEqual([a, b]);
        expect([a, b]).not.toContain(after[1]);
    });

    it('gives equal items different keys which stay', () => {
        const [before, after] = keysAfter(['', ''], ['', '']);

        expect(new Set(before).size).toBe(2);
        expect(after).toEqual(before);
    });

    it('recognizes an item whose fields come back in another order', () => {
        const [[first, second], after] = keysAfter([{ x: 1, y: 2 }, { x: 3 }], [{ x: 3 }, { y: 2, x: 1 }]);

        expect(after).toEqual([second, first]);
    });
});

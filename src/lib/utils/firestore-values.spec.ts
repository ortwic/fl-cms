import { describe, it, expect } from 'vitest';
import { GeoPoint, Timestamp } from 'firebase/firestore';
import { parseGeoPoint, toDocumentPath, toPlainValue } from './firestore-values';

describe('parseGeoPoint', () => {
    it.each(['37.98, 23.72', '37.98 23.72', ' 37.98;23.72 '])('reads "%s"', (text) => {
        const position = parseGeoPoint(text);

        expect(position).toEqual(new GeoPoint(37.98, 23.72));
    });

    it.each(['', '37.98', '37,98, 23', '91, 0', '0, 181', 'north, east'])('rejects "%s"', (text) => {
        const position = parseGeoPoint(text);

        expect(position).toBeUndefined();
    });
});

describe('toDocumentPath', () => {
    it.each([
        ['writers/ada', 'writers/ada'],
        [' /writers/ada/ ', 'writers/ada'],
        ['ada', 'writers/ada'],
    ])('reads "%s" as %s', (text, expected) => {
        const path = toDocumentPath(text, 'writers');

        expect(path).toBe(expected);
    });

    it.each([['', 'writers'], ['ada', ''], ['writers/ada/books', ''], ['writers//ada/x', '']])(
        'rejects "%s" in "%s"', (text, collectionPath) => {
            const path = toDocumentPath(text, collectionPath);

            expect(path).toBeUndefined();
        });
});

describe('toPlainValue', () => {
    it.each([
        [new GeoPoint(1, 2), { latitude: 1, longitude: 2 }],
        [Timestamp.fromMillis(0), '1970-01-01T00:00:00.000Z'],
        ['text', 'text'],
    ])('turns %o into %o', (value, expected) => {
        const plain = toPlainValue(value);

        expect(plain).toEqual(expected);
    });
});

import { DocumentReference, GeoPoint, Timestamp } from 'firebase/firestore';

/** The value types of Firestore which are objects, so they are neither maps nor texts. */

const COORDINATES = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

export const formatGeoPoint = ({ latitude, longitude }: GeoPoint) => `${latitude}, ${longitude}`;

/** `undefined` if the coordinates are outside of the globe. */
export function createGeoPoint(latitude: number, longitude: number): GeoPoint | undefined {
    const isValid = Math.abs(latitude) <= MAX_LATITUDE && Math.abs(longitude) <= MAX_LONGITUDE;
    return isValid ? new GeoPoint(latitude, longitude) : undefined;
}

/** Reads `latitude, longitude`, `undefined` if the text is no valid position. */
export function parseGeoPoint(text: string): GeoPoint | undefined {
    const [, latitude, longitude] = (COORDINATES.exec(text) ?? []).map(Number);
    return createGeoPoint(latitude ?? NaN, longitude ?? NaN);
}

/** The full path of a document, an id alone belongs to the given collection. */
export function toDocumentPath(text: string, collectionPath = ''): string | undefined {
    const input = text.trim().replace(/^\/|\/$/g, '');
    const path = input.includes('/') || !collectionPath ? input : `${collectionPath}/${input}`;
    const segments = path.split('/');
    const isDocumentPath = !!input && segments.length % 2 === 0 && segments.every(Boolean);
    return isDocumentPath ? path : undefined;
}

/** A position or a reference as text, every other value stays as it is. */
export function toReadableValue(value: unknown): unknown {
    if (value instanceof GeoPoint) {
        return formatGeoPoint(value);
    }
    return value instanceof DocumentReference ? value.path : value;
}

/** Values which can be written to a file, for use as a replacer. */
export function toPlainValue(value: unknown): unknown {
    if (value instanceof Timestamp) {
        return value.toDate().toISOString();
    }
    if (value instanceof GeoPoint) {
        return { latitude: value.latitude, longitude: value.longitude };
    }
    return value instanceof DocumentReference ? value.path : value;
}

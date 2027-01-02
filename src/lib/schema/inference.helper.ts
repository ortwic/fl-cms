import { DocumentReference, GeoPoint, Timestamp } from 'firebase/firestore';
import { buildEntityPropertiesFromData, type InferenceTypeBuilder } from '../packages/schema_inference';

export async function buildEntityProperties<T extends {}>(data: T[]) {
    return adaptProperties(await buildEntityPropertiesFromData(data, defaultTypeBuilder));
}

/** Adapts the inferred FireCMS properties to the LighterCMS schema, which has own data types for URLs and files. */
function adaptProperties(properties: Record<string, any>): Record<string, any> {
    return Object.fromEntries(Object.entries(properties).map(([key, property]) => [key, adaptProperty(property)]));
}

function adaptProperty({ email, ...property }: Record<string, any>): Record<string, any> {
    if (property.properties) {
        property.properties = adaptProperties(property.properties);
    }
    if (property.of) {
        property.of = adaptProperty(property.of);
    }
    if (property.dataType !== 'string') {
        return property;
    }
    if (property.url) {
        return { ...property, dataType: 'url' };
    }
    if (property.storage) {
        const isImage = property.storage.acceptedFiles?.some((type: string) => type.startsWith('image/'));
        return { ...property, dataType: 'file', ...(isImage && { preview: 'image' }) };
    }
    return property;
}

export const defaultTypeBuilder: InferenceTypeBuilder = (value: any) => {
    if (typeof value === "number")
        return "number";
    else if (typeof value === "string")
        return "string";
    else if (typeof value === "boolean")
        return "boolean";
    else if (Array.isArray(value))
        return "array";
    else if (value instanceof Timestamp)
        return "date";
    else if (value instanceof GeoPoint)
        return "geopoint";
    else if (value instanceof DocumentReference)
        return "reference";
    return "map";
};
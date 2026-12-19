import { describe, it, expect } from 'vitest';
import { firstValueFrom, of } from 'rxjs';
import type { Collection } from '../../models/schema.type';
import type { DocumentStore } from './document.service';
import { SchemaStore } from './schema.service';

const text = (order?: number) => ({ dataType: 'string', ...(order === undefined ? {} : { order }) });

// Firestore returns the keys of maps alphabetically
const venues = {
    id: 'venues',
    name: 'Venues',
    path: 'venues',
    properties: { capacity: text(2), id: text(0), name: text(1) },
    subcollections: [
        { id: 'halls', name: 'Halls', path: 'venues/halls', properties: { label: text(1), size: text(0) } },
    ],
} as unknown as Collection;

const createSchemaStore = () => new SchemaStore({ documents$: of([venues]), getDocument: () => of(venues) } as unknown as DocumentStore<Collection>);
const keys = (collection: Collection | null | undefined) => Object.keys(collection?.properties ?? {});

describe('SchemaStore', () => {
    it('getCollectionFromSchemaPath() returns the properties in the sequence of their order', async () => {
        const collection = await firstValueFrom(createSchemaStore().getCollectionFromSchemaPath('venues'));

        expect(keys(collection)).toEqual(['id', 'name', 'capacity']);
    });

    it('getCollectionFromSchemaPath() returns the properties of a subcollection in the sequence of their order', async () => {
        const collection = await firstValueFrom(createSchemaStore().getCollectionFromSchemaPath('venues', 'halls'));

        expect(keys(collection)).toEqual(['size', 'label']);
    });

    it('collections$ lists the collections with their properties in the sequence of their order', async () => {
        const collections = await firstValueFrom(createSchemaStore().collections$);

        expect(collections.map(keys)).toEqual([['id', 'name', 'capacity'], ['size', 'label']]);
    });
});

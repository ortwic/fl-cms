import { describe, it, expect, beforeEach } from 'vitest';
import { BehaviorSubject, firstValueFrom, map } from 'rxjs';
import { SchemaStore } from './schema.service';
import type { DocumentStore } from './document.service';
import type { Collection } from '../../models/schema.type';
import type { Properties } from '../../packages/firecms_core/types/properties.simple';

// in-memory store; arrays are replaced on write, as in Firestore
function createStore() {
    const docs$ = new BehaviorSubject<Collection[]>([]);
    const find = (id?: string) => docs$.value.find((d) => d.id === id);
    return {
        documents$: docs$.asObservable(),
        getDocument: (id?: string) => docs$.pipe(map(() => structuredClone(find(id) ?? null))),
        setDocument: async (document: Collection, merge = true) => {
            const stored = structuredClone({ ...(merge ? find(document.id) : {}), ...document });
            docs$.next([...docs$.value.filter((d) => d.id !== document.id), stored]);
            return true;
        },
        removeDocuments: async (...ids: string[]) => {
            docs$.next(docs$.value.filter((d) => !ids.includes(d.id)));
            return true;
        },
    };
}

describe('schema store with deeply nested subcollections', () => {
    let schema: SchemaStore;

    const get = (...path: string[]) => firstValueFrom(schema.getCollectionFromSchemaPath(...path));

    beforeEach(async () => {
        schema = new SchemaStore(createStore() as unknown as DocumentStore<Collection>);
        await schema.createCollections('a/b/c/d');
    });

    it('creates the structure with the path on every level', async () => {
        expect(await get('a')).toEqual({
            id: 'a', name: 'a', path: 'a', subcollections: [{
                id: 'b', name: 'b', path: 'a/b', subcollections: [{
                    id: 'c', name: 'c', path: 'a/b/c', subcollections: [{
                        id: 'd', name: 'd', path: 'a/b/c/d', subcollections: [],
                    }],
                }],
            }],
        });
    });

    it('provides path, pathSegments and parent on every level', async () => {
        const collections = await firstValueFrom(schema.collections$);

        expect(collections.map((c) => c.path)).toEqual(['a', 'a/b', 'a/b/c', 'a/b/c/d']);
        expect(collections.map((c) => c.pathSegments)).toEqual([['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]);
        expect(collections.map((c) => c.parent)).toEqual([undefined, ...collections.slice(0, -1)]);
    });

    it('reads the deepest collection by schema path and by full path', async () => {
        expect((await get('a', 'b', 'c', 'd'))?.path).toBe('a/b/c/d');
        expect((await schema.getCollectionAsync('a/1/b/2/c/3/d'))?.path).toBe('a/b/c/d');
    });

    it('updates the properties of the deepest collection only', async () => {
        const expected = (await get('a'))!;
        const properties: Properties = { title: { dataType: 'string' } };
        expected.subcollections![0]!.subcollections![0]!.subcollections![0]!.properties = properties;
        const target = (await firstValueFrom(schema.collections$)).find((c) => c.path === 'a/b/c/d')!;

        await schema.updateProperties({ ...target, properties }, false);

        expect(await get('a')).toEqual(expected);
    });

    it('removes the deepest collection only', async () => {
        const root = (await get('a'))!;
        const c = root.subcollections![0]!.subcollections![0]!;
        c.subcollections!.push({ id: 'sibling', name: 'sibling', path: 'a/b/c/sibling', subcollections: [] });
        const store = createStore();
        await store.setDocument(root);
        schema = new SchemaStore(store as unknown as DocumentStore<Collection>);
        const expected = structuredClone(root);
        expected.subcollections![0]!.subcollections![0]!.subcollections!.shift();

        await schema.removeCollections('a/b/c/d');

        expect(await get('a')).toEqual(expected);
    });
});

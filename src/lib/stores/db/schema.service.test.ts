import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { collection, doc, getDocFromServer, setDoc, type Firestore } from "firebase/firestore";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { filter, firstValueFrom, map } from 'rxjs';
import { SchemaStore } from './schema.service';
import { setupTestEnvironment } from "../../../tests/firebase.setup";
import type { Properties } from '../../packages/firecms_core/types/properties.simple';
import { DocumentStore } from './document.service';
import type { Collection } from '../../models/schema.type';
import { schemeNestedSub, schemeRoot, schemeSub } from '../../../tests/seed.data';

describe('schema store (Firestore emulator)', () => {
    let testEnv: RulesTestEnvironment | undefined;
    let firestore: Firestore;
    let store: DocumentStore<Collection>;
    let schema: SchemaStore;

    const connect = () => testEnv!.unauthenticatedContext().firestore() as unknown as Firestore;
    const get = (...path: string[]) => firstValueFrom(schema.getCollectionFromSchemaPath(...path));
    // waits until the listener has delivered the collection
    const listed = (path: string) => firstValueFrom(schema.collections$.pipe(
        map((collections) => collections.find((c) => c.path === path)),
        filter((c) => c !== undefined),
    ));
    const setProperties = async (path: string, properties: Properties) =>
        schema.updateProperties({ ...(await listed(path)), properties }, false);
    const number: Properties = { num: { dataType: 'number' } };
    const date: Properties = { day: { dataType: 'date' } };

    beforeAll(async () => {
        testEnv = await setupTestEnvironment('fl-cms-test-schema');
        // the first request to the emulator is slow
        await getDocFromServer(doc(connect(), '__schema', 'warmup'));
    }, 30_000);

    beforeEach(async () => {
        await testEnv!.clearFirestore();
        // a new client per test, so that no test sees the local cache of another one
        firestore = connect();
        await setDoc(doc(collection(firestore, '__schema'), schemeRoot.id), schemeRoot);
        store = new DocumentStore<Collection>(firestore, '__schema');
        schema = new SchemaStore(store);
    });

    afterAll(async () => {
        await testEnv?.cleanup();
    });

    describe('subcollections nested deeper than two levels', () => {
        const node = (path: string, ...subcollections: Collection[]): Collection => {
            const id = path.split('/').at(-1)!;
            return { id, name: id, path, subcollections };
        };
        const tree = (...leaves: Collection[]) => node('a', node('a/b', node('a/b/c', ...leaves)));

        beforeEach(async () => {
            await schema.createCollections('a/b/c/d');
        });

        it('creates the structure with the path on every level', async () => {
            expect(await get('a')).toEqual(tree(node('a/b/c/d')));
        });

        it('provides path, pathSegments and parent on every level', async () => {
            // the stream starts with [], wait until the listener has delivered the tree
            const collections = await firstValueFrom(schema.collections$.pipe(
                map((all) => all.filter((c) => c.path.split('/')[0] === 'a')),
                filter((all) => all.some((c) => c.path === 'a/b/c/d')),
            ));

            expect(collections.map((c) => c.path)).toEqual(['a', 'a/b', 'a/b/c', 'a/b/c/d']);
            expect(collections.map((c) => c.pathSegments)).toEqual([['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]);
            expect(collections.map((c) => c.parent)).toEqual([undefined, ...collections.slice(0, -1)]);
        });

        it('reads the deepest collection by schema path', async () => {
            expect(await get('a', 'b', 'c', 'd')).toEqual(node('a/b/c/d'));
        });

        it('reads the deepest collection by full path', async () => {
            expect(await schema.getCollectionAsync('a/1/b/2/c/3/d')).toEqual(node('a/b/c/d'));
        });

        it('updates the properties of the deepest collection only', async () => {
            await setProperties('a/b/c/d', number);

            expect(await get('a')).toEqual(tree({ ...node('a/b/c/d'), properties: number }));
        });

        it('removes the deepest collection only', async () => {
            const sibling = node('a/b/c/sibling');
            await store.setDocument(tree(node('a/b/c/d'), sibling), false);

            await schema.removeCollections('a/b/c/d');

            expect(await get('a')).toEqual(tree(sibling));
        });

        it('adds a second branch to an existing subcollection', async () => {
            await schema.createCollections('a/b/e');

            const root = await get('a');
            expect(root?.subcollections?.map((c) => c.id)).toEqual(['b']);
            expect(root?.subcollections?.[0]?.subcollections?.map((c) => c.id)).toEqual(['c', 'e']);
        });

        it('updates a subcollection that has the same id as the root', async () => {
            await schema.createCollections('x/y/x');

            await setProperties('x/y/x', number);

            expect((await get('x'))?.properties).toBeUndefined();
            expect((await get('x', 'y', 'x'))?.properties).toEqual(number);
        });
    });

    describe('reading', () => {
        it('returns nothing for an unknown collection', async () => {
            expect(await get('invalid')).toBeFalsy();
        });

        it.each([
            [['root'], schemeRoot],
            [['root', 'sub1'], schemeSub],
            [['root', 'sub1', 'sub11'], schemeNestedSub],
        ])('returns the node for the schema path %j', async (path, expected) => {
            expect(await get(...path)).toEqual(expected);
        });

        it.each([
            ['root', 'root'],
            ['root/1/sub1', 'root/sub1'],
            ['root/1/sub1/2/sub11', 'root/sub1/sub11'],
        ])('resolves the full path %s to %s', async (fullPath, expected) => {
            expect((await schema.getCollectionAsync(fullPath))?.path).toBe(expected);
        });
    });

    describe('creating', () => {
        it('creates a root collection', async () => {
            await schema.createCollections('single');

            expect((await get('single'))?.path).toBe('single');
        });

        it.each(['foo', 'foo/bar', 'foo/bar/baz'])('creates %s as part of foo/bar/baz', async (path) => {
            await schema.createCollections('foo/bar/baz');

            expect((await get(...path.split('/')))?.path).toBe(path);
        });

        it('adds a second subcollection to an existing root', async () => {
            await schema.createCollections('foo/bar');

            await schema.createCollections('foo/baz');

            expect((await get('foo'))?.subcollections?.map((c) => c.path)).toEqual(['foo/bar', 'foo/baz']);
        });

        it('keeps existing properties when subcollections are added', async () => {
            await schema.createCollections('foo');
            await setProperties('foo', number);

            await schema.createCollections('foo/bar/baz');

            expect((await get('foo'))?.properties).toEqual(number);
        });
    });

    describe('removing', () => {
        it.each(['root/sub1', 'root/sub1/sub11'])('removes %s', async (path) => {
            await schema.removeCollections(path);

            expect(await get(...path.split('/'))).toBeFalsy();
        });

        it('keeps the parent of a removed subcollection', async () => {
            await schema.removeCollections('root/sub1/sub11');

            expect(await get('root', 'sub1')).toEqual({ ...schemeSub, subcollections: [] });
        });
    });

    describe('updating properties', () => {
        beforeEach(async () => {
            await schema.createCollections('foo/bar/baz');
        });

        it.each(['foo', 'foo/bar', 'foo/bar/baz'])('stores the properties of %s', async (path) => {
            await setProperties(path, number);

            expect((await get(...path.split('/')))?.properties).toEqual(number);
        });

        it.each(['foo', 'foo/bar', 'foo/bar/baz'])('merges with the existing properties of %s', async (path) => {
            await setProperties(path, number);

            await setProperties(path, date);

            expect((await get(...path.split('/')))?.properties).toEqual({ ...number, ...date });
        });

        it.each([
            ['foo', ['foo/bar', 'foo/bar/baz']],
            ['foo/bar', ['foo', 'foo/bar/baz']],
            ['foo/bar/baz', ['foo', 'foo/bar']],
        ])('updating %s leaves %j unchanged', async (path, others) => {
            for (const other of others) {
                await setProperties(other, date);
            }

            await setProperties(path, number);

            for (const other of others) {
                expect((await get(...other.split('/')))?.properties).toEqual(date);
            }
        });

        it('does not create root documents for subcollections', async () => {
            await setProperties('foo/bar/baz', number);

            const snapshots = await Promise.all(['bar', 'baz'].map((id) => getDocFromServer(doc(firestore, '__schema', id))));
            expect(snapshots.map((s) => s.exists())).toEqual([false, false]);
        });
    });
});

describe('schema store without write permission (Firestore emulator)', () => {
    let testEnv: RulesTestEnvironment | undefined;

    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            projectId: 'fl-cms-test-schema-readonly',
            firestore: {
                rules: `rules_version = '2';
                    service cloud.firestore {
                        match /databases/{database}/documents {
                            match /{document=**} {
                                allow read;
                                allow write: if false;
                            }
                        }
                    }`,
            },
        });
    });

    beforeEach(async () => {
        await testEnv!.clearFirestore();
        await testEnv!.withSecurityRulesDisabled(async (context) => {
            const firestore = context.firestore() as unknown as Firestore;
            await setDoc(doc(firestore, '__schema', schemeRoot.id), schemeRoot);
        });
    });

    afterAll(async () => {
        await testEnv?.cleanup();
    });

    it.each(['root', 'root/sub1'])('rejects removing %s', async (path) => {
        const firestore = testEnv!.unauthenticatedContext().firestore() as unknown as Firestore;
        const schema = new SchemaStore(new DocumentStore<Collection>(firestore, '__schema'));

        await expect(schema.removeCollections(path)).rejects.toMatchObject({ code: 'permission-denied' });
    });
});

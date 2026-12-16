import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { collection, doc, getDocFromServer, setDoc, type Firestore } from "firebase/firestore";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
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

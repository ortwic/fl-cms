import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GeoPoint, collection, doc, getDocFromServer, getDocs, setDoc, type Firestore } from 'firebase/firestore';
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { filter, firstValueFrom } from 'rxjs';
import { setupTestEnvironment } from '../../../tests/firebase.setup';
import { DocumentStore } from './document.service';
import { HELPER_ID } from '../../models/content.type';

// own collection and ids, the seed data uses websites, posts, comments, users
const COLLECTION = 'docstore';
type Item = { id: string; title?: string; views?: number; list?: { text: string; [HELPER_ID]: number }[] };

describe('document store firebase tests', () => {
    let testEnv: RulesTestEnvironment;
    let firestore: Firestore;
    let store: DocumentStore<Item>;

    beforeEach(async () => {
        testEnv = await setupTestEnvironment('fl-cms-test-document-service');
        await testEnv.clearFirestore();
        firestore = testEnv.unauthenticatedContext().firestore() as unknown as Firestore;
        store = new DocumentStore<Item>(firestore, COLLECTION);
    });

    afterEach(async () => {
        await testEnv?.clearFirestore();
        await testEnv?.cleanup();
    });

    // reads from the server, so that the local cache cannot satisfy the assertion
    async function stored(id: string) {
        const snapshot = await getDocFromServer(doc(firestore, COLLECTION, id));
        return snapshot.exists() ? snapshot.data() : undefined;
    }

    async function storedIds() {
        const snapshot = await getDocs(collection(firestore, COLLECTION));
        return snapshot.docs.map((d) => d.id).sort();
    }

    describe('setDocuments', () => {
        it('creates new documents and merges into existing ones', async () => {
            await setDoc(doc(firestore, COLLECTION, 'old'), { title: 'before', views: 7 });

            const result = await store.setDocuments({ id: 'old', title: 'after' }, { id: 'new', title: 'created' });

            expect(result).toBe(true);
            // toMatchObject: the stored document also carries its id as a field, not asserted here
            expect(await stored('old')).toMatchObject({ title: 'after', views: 7 });
            expect(await stored('new')).toMatchObject({ title: 'created' });
        });
    });

    describe('setDocument', () => {
        it('stores references and positions as Firestore types', async () => {
            const writer = doc(firestore, 'writers', 'ada');

            await store.setDocument({ id: 'typed', writers: [writer], place: new GeoPoint(1, 2) } as any);

            const result = await stored('typed');
            expect(result!.writers[0].path).toBe('writers/ada');
            expect(result!.place.isEqual(new GeoPoint(1, 2))).toBe(true);
        });

        it('stores and emits the new order of list items which differ only in their helper id', async () => {
            const first = { text: 'same', [HELPER_ID]: 1 };
            const second = { text: 'same', [HELPER_ID]: 2 };
            await setDoc(doc(firestore, COLLECTION, 'ordered'), { list: [first, second] });

            await store.setDocument({ id: 'ordered', list: [second, first] });

            const emitted = await firstValueFrom(
                store.getDocument('ordered').pipe(filter((item) => item?.list?.[0][HELPER_ID] === second[HELPER_ID]))
            );
            expect(emitted?.list).toEqual([second, first]);
            expect((await stored('ordered'))?.list).toEqual([second, first]);
        });
    });

    describe('documents$', () => {
        it('emits the stored documents with their id', async () => {
            await setDoc(doc(firestore, COLLECTION, 'one'), { title: 'One' });
            await setDoc(doc(firestore, COLLECTION, 'two'), { title: 'Two' });

            const documents = await firstValueFrom(store.documents$.pipe(filter((items) => items.length === 2)));

            expect(documents).toEqual(
                expect.arrayContaining([
                    { id: 'one', title: 'One' },
                    { id: 'two', title: 'Two' },
                ])
            );
        });
    });

    describe('getDocumentsAsync', () => {
        it('returns the next page for a cursor and no cursor after the last page', async () => {
            for (const id of ['p1', 'p2', 'p3']) {
                await setDoc(doc(firestore, COLLECTION, id), { title: id });
            }

            const first = await store.getDocumentsAsync(null, 2);
            expect(first.docs.map((d) => d.id)).toEqual(['p1', 'p2']);
            expect(first.nextCursor).not.toBeNull();

            const second = await store.getDocumentsAsync(first.nextCursor, 2);
            expect(second.docs.map((d) => d.id)).toEqual(['p3']);
            expect(second.nextCursor).toBeNull();
        });
    });

    describe('removeDocuments', () => {
        it('deletes only the given documents', async () => {
            for (const id of ['keep', 'drop1', 'drop2']) {
                await setDoc(doc(firestore, COLLECTION, id), { title: id });
            }

            const result = await store.removeDocuments('drop1', 'drop2');

            expect(result).toBe(true);
            expect(await storedIds()).toEqual(['keep']);
        });
    });
});

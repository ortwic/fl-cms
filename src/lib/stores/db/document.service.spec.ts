import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messageStack } from '../notification.store';

const fb = vi.hoisted(() => ({
    onSnapshot: vi.fn(),
    unsubscribe: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
    collection: (_store: unknown, path: string) => ({ path }),
    onSnapshot: fb.onSnapshot,
    doc: vi.fn(),
    writeBatch: vi.fn(),
    query: vi.fn(),
    getDocs: vi.fn(),
    setDoc: vi.fn(),
    startAfter: vi.fn(),
    limit: vi.fn(),
    getCountFromServer: vi.fn(),
}));
vi.mock('rxfire/firestore', () => ({ collectionData: vi.fn(), docData: vi.fn(), collectionCount: vi.fn() }));

import { writeBatch } from 'firebase/firestore';
import { DocumentStore } from './document.service';

const store = {} as never;

describe('DocumentStore.documents$', () => {
    beforeEach(() => {
        fb.onSnapshot.mockReset().mockReturnValue(fb.unsubscribe);
        fb.unsubscribe.mockReset();
        while (messageStack.pop());
    });

    it('emits the documents of a snapshot', () => {
        fb.onSnapshot.mockImplementation((_ref, next) => {
            next({ docs: [{ id: 'a', data: () => ({ name: 'A' }) }] });
            return fb.unsubscribe;
        });
        const seen: unknown[] = [];
        new DocumentStore(store, 'schemas').documents$.subscribe((d) => seen.push(d));
        expect(seen).toEqual([[], [{ id: 'a', name: 'A' }]]);
    });

    it('shows a readable error instead of failing silently when Firestore rejects the listener', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        fb.onSnapshot.mockImplementation((_ref, _next, error) => {
            error(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }));
            return fb.unsubscribe;
        });
        const errors: unknown[] = [];
        let completed = false;
        new DocumentStore(store, 'schemas').documents$.subscribe({
            next: () => {},
            error: (e) => errors.push(e),
            complete: () => (completed = true),
        });

        expect(errors).toEqual([]);
        expect(completed).toBe(true);
        const message = messageStack.pop();
        expect(message?.type).toBe('error');
        expect(message?.message).toContain('"schemas"');
    });

    it('stops the Firestore listener on unsubscribe', () => {
        const subscription = new DocumentStore(store, 'schemas').documents$.subscribe();
        subscription.unsubscribe();
        expect(fb.unsubscribe).toHaveBeenCalledTimes(1);
    });
});

describe('DocumentStore.setDocuments', () => {
    function mockBatch(commit: () => Promise<void>) {
        const batch = { set: vi.fn(), commit: vi.fn(commit) };
        vi.mocked(writeBatch).mockReturnValue(batch as never);
        return batch;
    }

    beforeEach(() => {
        while (messageStack.pop());
    });

    it('returns true when the batch is committed', async () => {
        const batch = mockBatch(() => Promise.resolve());

        const result = await new DocumentStore(store, 'pages').setDocuments({ id: 'a' } as never);

        expect(result).toBe(true);
        expect(batch.commit).toHaveBeenCalledTimes(1);
        expect(messageStack.pop()).toBeFalsy();
    });

    it('returns false and shows the error when Firestore rejects the batch', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'debug').mockImplementation(() => {});
        mockBatch(() => Promise.reject(new Error('Missing or insufficient permissions.')));

        const result = await new DocumentStore(store, 'pages').setDocuments({ id: 'a' } as never);

        expect(result).toBe(false);
        const message = messageStack.pop();
        expect(message?.type).toBe('error');
        expect(message?.message).toContain('Missing or insufficient permissions.');
    });
});

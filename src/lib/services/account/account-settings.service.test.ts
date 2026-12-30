import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import type { User } from 'firebase/auth';
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { readFileSync } from 'fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createAccountSettings } from './account-settings.service';

const config = { apiKey: 'k', authDomain: 'p.example', projectId: 'p', appId: '1' };

describe('settings of an account with the rules of LighterCMS', () => {
    let testEnv: RulesTestEnvironment;

    const firestoreOf = (uid: string) => testEnv.authenticatedContext(uid).firestore() as unknown as Firestore;
    const settingsOf = (uid: string) => createAccountSettings(firestoreOf(uid), uid);

    // the first start of the emulator can take longer than the test timeout
    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            projectId: 'demo-lightercms-account',
            firestore: { rules: readFileSync('firebase/lightercms.rules', 'utf8') },
        });
    }, 15_000);

    beforeEach(() => testEnv.clearFirestore());

    afterAll(() => testEnv?.cleanup());

    it('reads back the saved projects and the selection, without undefined fields', async () => {
        const settings = settingsOf('alice');

        await settings.saveProject('p', { ...config, databaseURL: undefined });
        await settings.selectProject('p');

        expect(await settings.read()).toEqual({ selectedProjectId: 'p', firebaseConfigs: { p: config } });
    });

    it('selects a remaining project after the selected one was removed', async () => {
        const settings = settingsOf('alice');
        await settings.saveProject('p', config);
        await settings.saveProject('q', { ...config, projectId: 'q' });
        await settings.selectProject('q');

        await settings.removeProject('q');

        expect((await settings.read()).selectedProjectId).toBe('p');
    });

    it('does not save the config of an emulator', async () => {
        const settings = settingsOf('alice');

        await settings.saveProject('p', { ...config, appId: '1:2:localhost:4' });

        expect((await settings.read()).firebaseConfigs).toEqual({});
    });

    it('creates the account from the profile of the user, only once', async () => {
        const settings = settingsOf('alice');
        const profile = {
            displayName: 'Alice',
            email: 'alice@example.com',
            photoURL: null,
            metadata: { creationTime: 'Thu, 01 Oct 2026 10:00:00 GMT' },
        } as unknown as User;
        await settings.selectProject('p');

        await settings.read(profile);
        await settings.read({ ...profile, displayName: 'Bob' } as User);

        const account = (await getDoc(doc(firestoreOf('alice'), 'users/alice'))).data()!;
        expect(account).toMatchObject({ selectedProjectId: 'p', displayName: 'Alice', email: 'alice@example.com', photoURL: '' });
        expect(account.createdAt.toDate()).toEqual(new Date('2026-10-01T10:00:00Z'));
    });

    it('denies other users and visitors any access', async () => {
        const visitor = testEnv.unauthenticatedContext().firestore() as unknown as Firestore;
        await settingsOf('alice').saveProject('p', config);

        await assertFails(getDoc(doc(firestoreOf('bob'), 'users/alice/projects/p')));
        await assertFails(setDoc(doc(firestoreOf('bob'), 'users/alice'), { selectedProjectId: 'x' }));
        await assertFails(getDoc(doc(visitor, 'users/alice/projects/p')));
    });
});

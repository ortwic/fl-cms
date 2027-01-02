import { firstValueFrom, skip } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { session$ } from './session.service';

const state = vi.hoisted(() => ({ authEmulated: false, user: null as object | null }));
const calls = vi.hoisted(() => [] as string[]);

vi.mock('../../stores/app.store', async () => {
    const { defer, of } = await import('rxjs');
    const signIn = async () => void calls.push('project');
    return { appAdapter$: defer(() => of({ authEmulated: state.authEmulated, signIn })) };
});
vi.mock('./account.service', async () => {
    const { defer, of } = await import('rxjs');
    return { accountUser$: defer(() => of(state.user)), signOutAccount: vi.fn() };
});
vi.mock('./google-account.service', () => ({
    googleAccountService: {
        signInToAccount: async () => void calls.push('account'),
        signInToProject: async () => void calls.push('selected project'),
    },
}));

// the session starts without an account, the user follows
const session = () => firstValueFrom(session$.pipe(skip(state.user ? 1 : 0)));

describe('session$ signIn()', () => {
    beforeEach(() => {
        calls.length = 0;
        state.authEmulated = false;
        state.user = null;
    });

    it('signs in to the account and then to the selected project', async () => {
        await (await session()).signIn();

        expect(calls).toEqual(['account', 'selected project']);
    });

    it('signs in to the selected project only with an account', async () => {
        state.user = { uid: 'u' };

        await (await session()).signIn();

        expect(calls).toEqual(['selected project']);
    });

    it('signs in to an emulator without an account', async () => {
        state.authEmulated = true;

        await (await session()).signIn();

        expect(calls).toEqual(['project']);
    });
});

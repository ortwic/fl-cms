import { lastValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { session$ } from './session.service';

const fb = vi.hoisted(() => ({ validConfig: true, signOut: vi.fn(async () => {}), signOutAccount: vi.fn(async () => {}) }));

vi.mock('../../stores/app.store', async () => {
    const { defer, of } = await import('rxjs');
    return { appAdapter$: defer(() => of({ validConfig: fb.validConfig, signOut: fb.signOut })) };
});
vi.mock('./account.service', async () => {
    const { of } = await import('rxjs');
    return { accountUser$: of({ uid: 'u' }), signOutAccount: fb.signOutAccount };
});
vi.mock('./google-account.service', () => ({ googleAccountService: { reset: vi.fn() } }));

const session = () => lastValueFrom(session$);

describe('session$ signOut()', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        fb.validConfig = true;
    });

    it('signs out of the project and the account', async () => {
        await (await session()).signOut();

        expect(fb.signOut).toHaveBeenCalledOnce();
        expect(fb.signOutAccount).toHaveBeenCalledOnce();
    });

    it('signs out of the account without a selected project', async () => {
        fb.validConfig = false;

        await (await session()).signOut();

        expect(fb.signOut).not.toHaveBeenCalled();
        expect(fb.signOutAccount).toHaveBeenCalledOnce();
    });

    it('signs out of the account although the project fails', async () => {
        fb.signOut.mockRejectedValueOnce(new Error('offline'));

        await expect((await session()).signOut()).rejects.toThrow('offline');

        expect(fb.signOutAccount).toHaveBeenCalledOnce();
    });
});

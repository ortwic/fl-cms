import { describe, it, expect, vi, beforeEach } from 'vitest';
import { firstValueFrom, of } from 'rxjs';
import { signInWithGoogle } from './account.service';
import { googleAccountService } from './google-account.service';

const listProjects = vi.hoisted(() => vi.fn());

vi.mock('firebase/functions', () => ({ getFunctions: vi.fn(), httpsCallable: () => listProjects }));
vi.mock('./account.service', () => ({ getAccountApp: vi.fn(), signInWithGoogle: vi.fn() }));
vi.mock('./account-settings.service', () => ({ settingsSource$: of('cloud'), syncSettings: vi.fn() }));
vi.mock('../../stores/app.store', () => ({ appAdapter$: of() }));
vi.mock('../../stores/settings.store', () => ({ settingsStore: {} }));
vi.mock('../../stores/notification.store', () => ({ showError: vi.fn(), showInfo: vi.fn(), showWarn: vi.fn(),
    showProgress: (_label: string, task: () => Promise<unknown>) => task() }));

function signsIn(isNewUser: boolean) {
    vi.mocked(signInWithGoogle).mockResolvedValue({ user: {} as never, accessToken: 'token', isNewUser });
}

describe('GoogleAccountService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        googleAccountService.reset();
        listProjects.mockResolvedValue({ data: { projects: [{ projectId: 'p' }] } });
    });

    it('offers a new account to select its projects', async () => {
        signsIn(true);

        await googleAccountService.signInToAccount();

        expect(await firstValueFrom(googleAccountService.selection$)).toBe(true);
    });

    it('imports without a second sign in', async () => {
        signsIn(false);
        await googleAccountService.signInToAccount();
        expect(listProjects).not.toHaveBeenCalled();

        await googleAccountService.openSelection();

        expect(signInWithGoogle).toHaveBeenCalledTimes(1);
        expect(await firstValueFrom(googleAccountService.selection$)).toBe(true);
    });

    it('signs in again after the projects could not be loaded', async () => {
        signsIn(false);
        listProjects.mockRejectedValueOnce(new Error('denied'));

        await expect(googleAccountService.openSelection()).rejects.toThrow('denied');
        await googleAccountService.openSelection();

        expect(signInWithGoogle).toHaveBeenCalledTimes(2);
        expect(await firstValueFrom(googleAccountService.loading$)).toBe(false);
    });
});

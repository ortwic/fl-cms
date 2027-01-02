import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signInWithGoogle } from './account.service';
import { googleAccountService } from './google-account.service';

const createToken = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({ foreignProjectIds: [] as string[] }));
const adapter = vi.hoisted(() => ({
    validConfig: true,
    authEmulated: false,
    projectId: 'p',
    hasSession: vi.fn(async () => false),
    signIn: vi.fn(async () => {}),
    signInWithToken: vi.fn(async () => {}),
}));

vi.mock('firebase/functions', () => ({ getFunctions: vi.fn(), httpsCallable: () => createToken }));
vi.mock('./account.service', () => ({ getAccountApp: vi.fn(), signInWithGoogle: vi.fn() }));
vi.mock('./account-settings.service', async () => {
    const { of } = await import('rxjs');
    return { settingsSource$: of('cloud'), syncSettings: vi.fn() };
});
vi.mock('../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { appAdapter$: of(adapter) };
});
vi.mock('../../stores/settings.store', async () => {
    const { defer, of } = await import('rxjs');
    return { settingsStore: { settings$: defer(() => of({ ...state })) } };
});
vi.mock('../../stores/notification.store', () => ({ showError: vi.fn(), showInfo: vi.fn(), showWarn: vi.fn(),
    showProgress: (_label: string, task: () => Promise<unknown>) => task() }));

describe('GoogleAccountService signInToProject()', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        googleAccountService.reset();
        adapter.validConfig = true;
        adapter.authEmulated = false;
        state.foreignProjectIds = [];
        vi.mocked(signInWithGoogle).mockResolvedValue({ user: {} as never, accessToken: 'token', isNewUser: false });
        createToken.mockResolvedValue({ data: { customToken: 'custom' } });
    });

    it('signs in to an own project with a token of the account', async () => {
        await googleAccountService.signInToProject();

        expect(createToken).toHaveBeenCalledWith({ projectId: 'p', googleAccessToken: 'token' });
        expect(adapter.signInWithToken).toHaveBeenCalledWith('custom');
        expect(adapter.signIn).not.toHaveBeenCalled();
    });

    it('is loading until the sign in is done', async () => {
        const states: boolean[] = [];
        const subscription = googleAccountService.loading$.subscribe((state) => states.push(state));

        await googleAccountService.signInToProject();
        subscription.unsubscribe();

        expect(states.at(-1)).toBe(false);
        expect(states).toContain(true);
    });

    it('signs in to the project of another owner with its own sign in', async () => {
        state.foreignProjectIds = ['p'];

        await googleAccountService.signInToProject();

        expect(adapter.signIn).toHaveBeenCalledOnce();
        expect(createToken).not.toHaveBeenCalled();
    });

    it('signs in to an emulator with its own sign in', async () => {
        adapter.authEmulated = true;

        await googleAccountService.signInToProject();

        expect(adapter.signIn).toHaveBeenCalledOnce();
        expect(createToken).not.toHaveBeenCalled();
    });

    it('keeps an existing sign in', async () => {
        adapter.hasSession.mockResolvedValueOnce(true);

        await googleAccountService.signInToProject();

        expect(signInWithGoogle).not.toHaveBeenCalled();
        expect(adapter.signIn).not.toHaveBeenCalled();
        expect(adapter.signInWithToken).not.toHaveBeenCalled();
    });

    it('does nothing without a selected project', async () => {
        adapter.validConfig = false;

        await googleAccountService.signInToProject();

        expect(adapter.hasSession).not.toHaveBeenCalled();
        expect(signInWithGoogle).not.toHaveBeenCalled();
    });
});

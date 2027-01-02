import { getFunctions, httpsCallable } from 'firebase/functions';
import { BehaviorSubject, distinctUntilChanged, firstValueFrom, map, type ObservedValueOf } from 'rxjs';
import { appAdapter$ } from '../../stores/app.store';
import { showError, showInfo, showProgress, showWarn } from '../../stores/notification.store';
import { settingsStore } from '../../stores/settings.store';
import type { AppConfig } from '../../stores/settings.type';
import { getAccountApp, signInWithGoogle } from './account.service';
import { settingsSource$, syncSettings } from './account-settings.service';
import { FirebaseError } from 'firebase/app';

const CANCELLED_LOGIN_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];
const FUNCTIONS_REGION = 'europe-west1';
// Google access tokens are valid for one hour
const TOKEN_LIFETIME_MS = 50 * 60 * 1000;

export interface GoogleProject {
    projectId: string;
    displayName?: string;
}

export interface ProjectFailure {
    projectId: string;
    reason: string;
}

interface ProjectConnection {
    config: AppConfig;
    /** Why the domains of LighterCMS could not be authorized in the project. */
    domainError?: string;
}

interface TokenSignIn {
    signInWithToken(customToken: string): Promise<boolean>;
}

export async function safeExec(action: () => Promise<void>, failureMessage: string) {
    try {
        await action();
    } catch (error) {
        if (!(error instanceof FirebaseError && CANCELLED_LOGIN_CODES.includes(error.code))) {
            const reason = error instanceof Error ? error.message : String(error);
            showError(`${failureMessage}: ${reason}`, 10);
        }
    }
}

type ProjectAdapter = ObservedValueOf<typeof appAdapter$>;

class GoogleAccountService {
    private readonly projects = new BehaviorSubject<GoogleProject[]>([]);
    private readonly pending = new BehaviorSubject(0);
    private readonly selection = new BehaviorSubject(false);
    private googleAccessToken = '';
    private tokenExpiresAt = 0;

    readonly projects$ = this.projects.asObservable();
    /** Something takes a while, e.g. a function call or a sign in. */
    readonly loading$ = this.pending.pipe(map((pending) => pending > 0), distinctUntilChanged());
    /** The user shall select the projects to import. */
    readonly selection$ = this.selection.asObservable();

    /** Signs in with Google, a new account is offered to import its projects right away. */
    async signInToAccount(): Promise<void> {
        const isNewUser = await this.authenticate();
        // projects can only be saved to an account which can be reached
        if (isNewUser && await firstValueFrom(settingsSource$) === 'cloud') {
            await this.openSelection();
        }
    }

    /** Offers the Firebase projects for the import, signs in again only without a valid access token. */
    async openSelection(): Promise<void> {
        await this.ensureAccessToken();
        try {
            const { projects } = await this.whileLoading(
                'Loading your projects ...', 
                () => this.callFunction<{ projects: GoogleProject[] }>('listProjects')
            );
            this.projects.next(projects);
            if (projects.length > 0) {
                this.selection.next(true);
            } else {
                showInfo('This Google account has no Firebase projects');
            }
        } catch (error) {
            // the token may be the reason, the next attempt signs in again
            this.googleAccessToken = '';
            throw error;
        }
    }

    /**
     * Signs in to the selected project, unless the user is signed in there already. An own project is signed in
     * with a token of the account, the project of another owner or an emulator with its own sign in.
     * @returns whether the user is signed in to the selected project
     */
    async signInToProject(): Promise<boolean> {
        const adapter = await firstValueFrom(appAdapter$);
        return adapter.validConfig && (await adapter.hasSession() || this.startSession(adapter));
    }

    private async startSession(adapter: ProjectAdapter): Promise<boolean> {
        const { foreignProjectIds = [] } = await firstValueFrom(settingsStore.settings$);
        const hasOwnSignIn = adapter.authEmulated || foreignProjectIds.includes(adapter.projectId);
        return hasOwnSignIn
            ? adapter.signIn()
            : this.ensureAccessToken().then(() => this.signIn(adapter, adapter.projectId));
    }

    closeSelection(): void {
        this.selection.next(false);
    }

    /** Forgets what belongs to the signed in Google account. */
    reset(): void {
        this.googleAccessToken = '';
        this.projects.next([]);
        this.closeSelection();
    }

    /**
     * Saves the configs of the projects and starts to sign in to the first one, without waiting for it. A project
     * which cannot be connected does not stop the others, it is returned with the reason.
     */
    addProjects(projectIds: string[]): Promise<ProjectFailure[]> {
        return this.whileLoading('Adding projects ...', () => this.connectProjects(projectIds));
    }

    private async connectProjects(projectIds: string[]): Promise<ProjectFailure[]> {
        const connections: ProjectConnection[] = [];
        const failures: ProjectFailure[] = [];
        for (const projectId of projectIds) {
            try {
                const connection = await this.callFunction<ProjectConnection>('connectProject', { projectId });
                if (connection.domainError) {
                    showWarn(`${projectId}: the domains are not authorized: ${connection.domainError}`, 10);
                }
                connections.push(connection);
            } catch (error) {
                const reason = error instanceof Error ? error.message : String(error);
                failures.push({ projectId, reason });
            }
        }
        await this.saveAndStartSignIn(connections);
        return failures;
    }

    private async saveAndStartSignIn(connections: ProjectConnection[]): Promise<void> {
        const [first] = connections;
        if (first) {
            connections.forEach(({ config }) => settingsStore.saveFirebaseConfig(config));
            settingsStore.saveSelectedProjectId(first.config.projectId);
            const adapter = await firstValueFrom(appAdapter$);
            void this.signIn(adapter, first.config.projectId);
        }
    }

    /** A new role takes some minutes to be effective, so a failure is only a warning. */
    private async signIn(adapter: TokenSignIn, projectId: string): Promise<boolean> {
        try {
            return await this.whileLoading(`Signing in to ${projectId} ...`, async () => {
                const { customToken } = await this.callFunction<{ customToken: string }>(
                    'createProjectToken',
                    { projectId },
                );
                return adapter.signInWithToken(customToken);
            });
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            showWarn(`${projectId}: the sign in failed: ${reason}`, 10);
            return false;
        }
    }

    /** Signs in to the account again only without a valid access token. */
    private async ensureAccessToken(): Promise<void> {
        if (!this.googleAccessToken || Date.now() >= this.tokenExpiresAt) {
            await this.authenticate();
        }
    }

    private async authenticate(): Promise<boolean> {
        const { user, accessToken, isNewUser } = await signInWithGoogle();
        this.googleAccessToken = accessToken;
        this.tokenExpiresAt = Date.now() + TOKEN_LIFETIME_MS;
        // before projects are added, so that they are saved to the account
        await this.whileLoading('Loading your settings ...', () => syncSettings(user));
        return isNewUser;
    }

    private async whileLoading<Result>(label: string, task: () => Promise<Result>): Promise<Result> {
        this.pending.next(this.pending.value + 1);
        try {
            return await showProgress(label, task);
        } finally {
            this.pending.next(this.pending.value - 1);
        }
    }

    private async callFunction<Result>(name: string, request: { projectId?: string } = {}): Promise<Result> {
        const callable = httpsCallable<object, Result>(getFunctions(getAccountApp(), FUNCTIONS_REGION), name);
        const { data } = await callable({ ...request, googleAccessToken: this.googleAccessToken });
        return data;
    }
}

export const googleAccountService = new GoogleAccountService();

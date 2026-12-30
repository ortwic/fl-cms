import { getFunctions, httpsCallable } from 'firebase/functions';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { appAdapter$ } from '../../stores/app.store';
import { showError, showWarn } from '../../stores/notification.store';
import { settingsStore } from '../../stores/settings.store';
import type { AppConfig } from '../../stores/settings.type';
import { getProjectKey } from '../../utils/app.helper';
import { getAccountApp, signInWithGoogle, signOutAccount } from './account.service';
import { syncSettings } from './account-settings.service';
import { FirebaseError } from 'firebase/app';

const CANCELLED_LOGIN_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];
const FUNCTIONS_REGION = 'europe-west1';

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
    signInWithToken(customToken: string): Promise<void>;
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

class GoogleAccountService {
    private readonly projects = new BehaviorSubject<GoogleProject[]>([]);
    private googleAccessToken = '';

    readonly projects$ = this.projects.asObservable();

    /** Signs in with Google and publishes the Firebase projects of this account. */
    async connect(): Promise<GoogleProject[]> {
        const { user, accessToken } = await signInWithGoogle();
        this.googleAccessToken = accessToken;
        // before projects are added, so that they are saved to the account
        await syncSettings(user);
        const { projects } = await this.callFunction<{ projects: GoogleProject[] }>('listProjects');
        this.projects.next(projects);
        return projects;
    }

    /** Signs out of LighterCMS and of the current project. */
    async signOut(): Promise<void> {
        const adapter = await firstValueFrom(appAdapter$);
        await adapter.signOut();
        await signOutAccount();
        this.googleAccessToken = '';
        this.projects.next([]);
    }

    /**
     * Saves the configs of the projects and starts to sign in to the first one, without waiting for it. A project
     * which cannot be connected does not stop the others, it is returned with the reason.
     */
    async addProjects(projectIds: string[]): Promise<ProjectFailure[]> {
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
            settingsStore.saveSelectedProjectId(getProjectKey(first.config));
            const adapter = await firstValueFrom(appAdapter$);
            void this.signIn(adapter, first.config.projectId);
        }
    }

    /** A new role takes some minutes to be effective, so a failure is only a warning. */
    private async signIn(adapter: TokenSignIn, projectId: string): Promise<void> {
        try {
            const { customToken } = await this.callFunction<{ customToken: string }>('createProjectToken', { projectId });
            await adapter.signInWithToken(customToken);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            showWarn(`${projectId} is added, but the sign in failed: ${reason}`, 10);
        }
    }

    private async callFunction<Result>(name: string, request: { projectId?: string } = {}): Promise<Result> {
        const callable = httpsCallable<object, Result>(getFunctions(getAccountApp(), FUNCTIONS_REGION), name);
        const { data } = await callable({ ...request, googleAccessToken: this.googleAccessToken });
        return data;
    }
}

export const googleAccountService = new GoogleAccountService();

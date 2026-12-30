import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { appAdapter$ } from '../stores/app.store';
import { showWarn } from '../stores/notification.store';
import { settingsStore } from '../stores/settings.store';
import type { AppConfig } from '../stores/settings.type';
import { getProjectKey } from '../utils/app.helper';

/** The project of LighterCMS itself, its functions read the projects of the user. */
const LIGHTERCMS_CONFIG: FirebaseOptions = {
    apiKey: 'AIzaSyCQ4ueok2nKSuK1hvSxzMRLo_Kd3tmaBIg',
    authDomain: 'lightercms.firebaseapp.com',
    projectId: 'lightercms',
    appId: '1:869040062499:web:75792ad9bb186e1f0f3196',
};
const APP_NAME = 'lightercms-account';
const FUNCTIONS_REGION = 'europe-west1';
const GOOGLE_CLOUD_SCOPE = 'https://www.googleapis.com/auth/cloud-platform';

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

export class GoogleAccountService {
    private readonly projects = new BehaviorSubject<GoogleProject[]>([]);
    private app: FirebaseApp | undefined;
    private googleAccessToken = '';

    readonly projects$ = this.projects.asObservable();

    /** Signs in with Google and publishes the Firebase projects of this account. */
    async connect(): Promise<GoogleProject[]> {
        this.googleAccessToken = await this.requestAccessToken();
        const { projects } = await this.callFunction<{ projects: GoogleProject[] }>('listProjects');
        this.projects.next(projects);
        return projects;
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
        const callable = httpsCallable<object, Result>(getFunctions(this.getAccountApp(), FUNCTIONS_REGION), name);
        const { data } = await callable({ ...request, googleAccessToken: this.googleAccessToken });
        return data;
    }

    private getAccountApp(): FirebaseApp {
        this.app ??= initializeApp(LIGHTERCMS_CONFIG, APP_NAME);
        return this.app;
    }

    private async requestAccessToken(): Promise<string> {
        const provider = new GoogleAuthProvider();
        provider.addScope(GOOGLE_CLOUD_SCOPE);
        const result = await signInWithPopup(getAuth(this.getAccountApp()), provider);
        const accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
        if (!accessToken) {
            throw new Error('Google did not return an access token.');
        }
        return accessToken;
    }
}

export const googleAccountService = new GoogleAccountService();

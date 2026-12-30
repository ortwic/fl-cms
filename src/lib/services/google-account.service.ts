import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { BehaviorSubject } from 'rxjs';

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

export class GoogleAccountService {
    private readonly projects = new BehaviorSubject<GoogleProject[]>([]);
    private app: FirebaseApp | undefined;

    readonly projects$ = this.projects.asObservable();

    /** Signs in with Google and publishes the Firebase projects of this account. */
    async connect(): Promise<GoogleProject[]> {
        const googleAccessToken = await this.requestAccessToken();
        const listProjects = httpsCallable<{ googleAccessToken: string }, { projects: GoogleProject[] }>(
            getFunctions(this.getAccountApp(), FUNCTIONS_REGION),
            'listProjects',
        );
        const { data } = await listProjects({ googleAccessToken });
        this.projects.next(data.projects);
        return data.projects;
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

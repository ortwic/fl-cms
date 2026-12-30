import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Observable, shareReplay } from 'rxjs';

/** The project of LighterCMS itself: the account of the user, the functions and the settings. */
const LIGHTERCMS_CONFIG: FirebaseOptions = {
    apiKey: 'AIzaSyCQ4ueok2nKSuK1hvSxzMRLo_Kd3tmaBIg',
    authDomain: 'lightercms.firebaseapp.com',
    projectId: 'lightercms',
    appId: '1:869040062499:web:75792ad9bb186e1f0f3196',
};
const APP_NAME = 'lightercms-account';
const GOOGLE_CLOUD_SCOPE = 'https://www.googleapis.com/auth/cloud-platform';

let app: FirebaseApp | undefined;

export function getAccountApp(): FirebaseApp {
    app ??= initializeApp(LIGHTERCMS_CONFIG, APP_NAME);
    return app;
}

/** The signed in user of LighterCMS, Firebase keeps the sign in across page reloads. */
export const accountUser$ = new Observable<User | null>((subscriber) => onAuthStateChanged(
    getAuth(getAccountApp()),
    (user) => subscriber.next(user),
    (error) => subscriber.error(error),
)).pipe(shareReplay({ bufferSize: 1, refCount: false }));

/** Signs in to the account only, without access to the Google projects. */
export async function signInAccount(): Promise<void> {
    await signInWithPopup(getAuth(getAccountApp()), new GoogleAuthProvider());
}

/** The access token allows to manage the Google projects of the user, it is not stored. */
export async function signInWithGoogle(): Promise<{ user: User; accessToken: string }> {
    const provider = new GoogleAuthProvider();
    provider.addScope(GOOGLE_CLOUD_SCOPE);
    const result = await signInWithPopup(getAuth(getAccountApp()), provider);
    const accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
    if (!accessToken) {
        throw new Error('Google did not return an access token.');
    }
    return { user: result.user, accessToken };
}

export function signOutAccount(): Promise<void> {
    return signOut(getAuth(getAccountApp()));
}

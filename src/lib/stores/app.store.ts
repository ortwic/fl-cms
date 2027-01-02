import { BehaviorSubject, map, shareReplay } from "rxjs";
import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import type { Auth, User, UserCredential } from "firebase/auth";
import { connectAuthEmulator, EmailAuthProvider, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithCustomToken, signInWithPopup, signOut } from "firebase/auth";
import { Firestore, connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { shouldUseEmulator } from "../utils/app.helper";
import { showError, showInfo } from "./notification.store";
import { settingsStore } from "./settings.store";
import type { AppConfig, AppSettings } from "./settings.type";

const clientUser = new BehaviorSubject<User | null>(null);
export const currentClientUser$ = clientUser.asObservable();

const emulatedFirestores = new WeakSet<Firestore>();
const emulatedStorages = new WeakSet<FirebaseStorage>();
const emulatedAuths = new WeakSet<Auth>();
/** The one auth listener which updates the client user, it belongs to the current project. */
let authWatch: { auth: Auth; editRole?: string; stop?: () => void } | null = null;

function stopWatchingAuth(): void {
    authWatch?.stop?.();
    authWatch = null;
}
const userForEmulator = {
    email: `john.doe@example.com`,
    password: 'password',
    displayName: `John Doe`
} as const;

/** The config each app was started with, the Firebase app keeps it until the page is reloaded. */
const startConfigs = new Map<string, string>();

function differsFromStartConfig(config: AppConfig): boolean {
    const name = config.projectId;
    const sortedKeys = Object.keys(config).sort();
    const serialized = JSON.stringify(config, sortedKeys);
    const startConfig = startConfigs.get(name) ?? serialized;
    startConfigs.set(name, startConfig);
    return startConfig !== serialized;
}

class FirebaseAppAdapter {
    private app: FirebaseApp | null;
    private readonly config: AppConfig;
    private readonly editRole: string | undefined;
    readonly authEmulated: boolean;
    readonly isReloadRequired: boolean;

    constructor(settings: AppSettings) {
        const { customEditRole, ...config } = settings.firebaseConfigs[settings.selectedProjectId] || {};
        this.config = config;
        this.authEmulated = shouldUseEmulator(this.config.authDomain);
        this.editRole = !this.authEmulated ? customEditRole : undefined;
        this.app = this.getClientApp(this.config);
        const selectedConfig = settings.firebaseConfigs[settings.selectedProjectId];
        this.isReloadRequired = !!selectedConfig && differsFromStartConfig(selectedConfig);
    }

    get validConfig(): boolean {
        return this.config && 'apiKey' in this.config && 'authDomain' in this.config && 'projectId' in this.config;
    }

    private getClientApp(config: AppConfig): FirebaseApp | null {
        // without a selected project the config is empty
        if (config.projectId) {
            const name = config.projectId;
            return getApps().find((app) => app.name === name) ?? initializeApp(config, name);
        }
        return null;
    }

    get projectId(): string {
        return this.config.projectId!;
    }

    /** Whether the user is signed in to the project, waits for the sign in Firebase kept for it. */
    async hasSession(): Promise<boolean> {
        const auth = this.getAuth();
        await auth?.authStateReady();
        return !!auth?.currentUser;
    }

    getFirestore(): Firestore | null {
        if (this.app) {
            const store = getFirestore(this.app);
            if (shouldUseEmulator(this.config.databaseURL) && !emulatedFirestores.has(store)) {
                this.emulateFirestore(store);
            }

            return store;
        }
        return null;
    }

    private emulateFirestore(store: Firestore) {
        const url = new URL(this.config.databaseURL!);
        connectFirestoreEmulator(store, url.hostname, +url.port || 8080);
        showInfo(`Using emulator on ${url.host}`);
        emulatedFirestores.add(store);
    }

    getStorage(): FirebaseStorage | null {
        if (this.app) {
            // define storage bucket, otherwise emulator will crash bc of invalid url "match /b/{bucket}/o" in storage.rules
            const useEmulator = shouldUseEmulator(this.config.storageBucket);
            const bucket = useEmulator ? this.config.projectId : undefined;
            const storage = getStorage(this.app, bucket);
            if (useEmulator && !emulatedStorages.has(storage)) {
                const url = new URL(this.config.storageBucket!);
                connectStorageEmulator(storage, url.hostname, +url.port || 8188);
                showInfo(`Using emulator on ${url.hostname}:${url.port}`);
                emulatedStorages.add(storage);
            }

            return storage;
        }
        return null;
    }

    getAuth(): Auth | null {
        if (this.app) {
            const auth = getAuth(this.app);
            if (this.authEmulated && !emulatedAuths.has(auth)) {
                connectAuthEmulator(auth, this.config.authDomain!, { disableWarnings: true });
                emulatedAuths.add(auth);
            }
            this.watchAuth(auth);
            return auth;
        }

        return null;
    }

    private watchAuth(auth: Auth): void {
        if (authWatch?.auth !== auth || authWatch.editRole !== this.editRole) {
            stopWatchingAuth();
            const stop = onAuthStateChanged(auth, (user) => this.setSufficientUser(user).catch((error) => {
                showError(`Could not read the user claims: ${error?.message ?? error}`, 10);
            }));
            authWatch = { auth, editRole: this.editRole, stop };
        }
    }

    /** Picks up the sign in which Firebase kept for the project, e.g. after a page reload. */
    restoreSession(): void {
        if (this.validConfig) {
            try {
                this.getAuth();
            } catch (error: any) {
                showError(`Could not restore the sign in: ${error?.message ?? error}`, 10);
            }
        } else {
            stopWatchingAuth();
            clientUser.next(null);
        }
    }

    /** @returns whether the user is signed in with the role the project requires */
    async signIn(): Promise<boolean> {
        const auth = this.getAuth();
        if (auth) {
            const { user } = this.authEmulated 
                ? await this.signInToEmulator(auth)
                : await signInWithPopup(auth, new GoogleAuthProvider());
            return this.setSufficientUser(user);
        }
        return false;
    }

    async signInWithToken(customToken: string): Promise<boolean> {
        const auth = this.getAuth();
        if (auth) {
            const { user } = await signInWithCustomToken(auth, customToken);
            return this.setSufficientUser(user);
        }
        return false;
    }

    private async setSufficientUser(user: User | null): Promise<boolean> {
        if (user) {
            const { claims } = await user.getIdTokenResult(false);
            if (!this.editRole || claims.role === this.editRole) {
                showInfo(`Signed in to ${this.projectId}`);
                clientUser.next(user);
                return true;
            } 
            
            showError(`You are not an ${this.editRole}!
Set role to "${this.editRole}" with set-admin script and this uid: ${user.uid}`, 10);
        }
        clientUser.next(null);
        return false;
    }

    private async signInToEmulator(auth: Auth): Promise<UserCredential> {
        const credentials = EmailAuthProvider.credential(userForEmulator.email, userForEmulator.password);
        try {
            return await signInWithCredential(auth, credentials);
        } catch (error: any) {
            if (error.code == 'auth/user-not-found') {
                await this.seedAuthEmulator();
                return await signInWithCredential(auth, credentials);
            }

            throw error;
        }
    }

    private async seedAuthEmulator() {
        const res = await fetch(`${this.config.authDomain}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${this.config.apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userForEmulator)
        });

        if (res.ok) {
            const data = await res.json();
            showInfo('Created user ' + data.displayName);
            console.log(data);
        }
    }

    async signOut() {        
        const auth = this.getAuth();
        if (auth) {
            await signOut(auth);
            showInfo('Signed out');
        }
    }
}

// One shared adapter per settings change, no matter how many subscribers there are.
export const appAdapter$ = settingsStore.settings$.pipe(
    map((settings) => new FirebaseAppAdapter(settings)),
    shareReplay({ bufferSize: 1, refCount: false }),
);

export function startSessionRestore() {
    return appAdapter$.subscribe((adapter) => adapter.restoreSession());
}

export const isReloadRequired$ = appAdapter$.pipe(map((adapter) => adapter.isReloadRequired));

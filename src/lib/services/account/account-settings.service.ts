import type { User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, getFirestore, setDoc, type DocumentData, type DocumentReference, type Firestore } from 'firebase/firestore';
import { BehaviorSubject, type Subscription } from 'rxjs';
import type { UserAccount } from '../../models/user.type';
import { showError } from '../../stores/notification.store';
import { settingsStore } from '../../stores/settings.store';
import type { AppConfig, AppSettings, RemoteSettings } from '../../stores/settings.type';
import { shouldUseEmulator } from '../../utils/app.helper';
import { accountUser$, getAccountApp } from './account.service';

/** Where the settings come from. `unreachable`: signed in, but the settings of the account cannot be read. */
export type SettingsSource = 'loading' | 'local' | 'cloud' | 'unreachable';

interface AccountSettings extends RemoteSettings {
    /** With the signed in user, a missing account is created from its profile. */
    read(user?: User): Promise<AppSettings>;
}

async function createAccount(userDocument: DocumentReference, user: User, selectedProjectId = ''): Promise<void> {
    const account: UserAccount = {
        selectedProjectId,
        displayName: user.displayName ?? '',
        email: user.email ?? '',
        photoURL: user.photoURL ?? '',
        createdAt: new Date(user.metadata.creationTime ?? Date.now()),
    };
    try {
        await setDoc(userDocument, account, { merge: true });
    } catch (error) {
        // the settings can be used without it, the next sign in tries again
        showError(`Could not save your account: ${error instanceof Error ? error.message : error}`, 10);
    }
}

/** The settings of one user: `users/{uid}` with a `projects` collection. */
export function createAccountSettings(firestore: Firestore, uid: string): AccountSettings {
    const userDocument = doc(firestore, 'users', uid);
    const projects = collection(userDocument, 'projects'); // TODO use type AppConfig

    return {
        async read(user) {
            const [account, snapshot] = await Promise.all([getDocFromServer(userDocument), getDocsFromServer(projects)]);
            // a selection may have created the document before, without the profile
            if (user && !account.data()?.createdAt) {
                await createAccount(userDocument, user, account.data()?.selectedProjectId);
            }
            const firebaseConfigs = Object.fromEntries(
                snapshot.docs.map((project) => [project.id, project.data() as AppConfig]),
            );
            const storedId: string = account.data()?.selectedProjectId ?? '';
            const selectedProjectId = storedId in firebaseConfigs ? storedId : Object.keys(firebaseConfigs).at(0) ?? '';
            return { selectedProjectId, firebaseConfigs };
        },

        async saveProject(key, config) {
            // an emulator only exists on the machine of a developer
            if (!shouldUseEmulator(config.appId)) {
                // Firestore does not accept undefined
                await setDoc(doc(projects, key), JSON.parse(JSON.stringify(config)));
            }
        },

        removeProject: (key) => deleteDoc(doc(projects, key)),

        selectProject: (selectedProjectId) => setDoc(userDocument, { selectedProjectId }, { merge: true }),
    };
}

const source = new BehaviorSubject<SettingsSource>('loading');
export const settingsSource$ = source.asObservable();

let currentSync: { uid: string | null; done: Promise<void> } | undefined;

function useLocalSettings(nextSource: SettingsSource): void {
    settingsStore.restore();
    source.next(nextSource);
}

async function loadSettings(user: User | null): Promise<void> {
    const uid = user?.uid;
    if (user && uid) {
        try {
            const app = getAccountApp();
            const store = getFirestore(app);
            const account = createAccountSettings(store, uid);
            const settings = await account.read(user);
            // the user may have signed out in the meantime
            if (currentSync?.uid === uid) {
                settingsStore.useRemote(account, settings);
                source.next('cloud');
            }
            // TODO cristalize when an error is thrown and can we prevent it?
            // In which cases is an account unreachable? Can we remove the unreachable state?
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            showError(`Could not load the settings of your account: ${reason}`, 10);
            if (currentSync?.uid === uid) {
                // the next sign in tries again
                currentSync = undefined;
                useLocalSettings('unreachable');
            }
        }
    } else {
        useLocalSettings('local');
    }
}

/** Switches the settings to those of the user, the ones of this browser are used without a user. */
export function syncSettings(user: User | null): Promise<void> {
    const uid = user?.uid ?? null;
    if (!currentSync || currentSync.uid !== uid) {
        currentSync = { uid, done: Promise.resolve() };
        currentSync.done = loadSettings(user);
    }
    return currentSync.done;
}

/** Follows the sign in and sign out of the user. */
export function startSettingsSync(): Subscription {
    let user: User | null = null;
    const retry = () => {
        if (source.value === 'unreachable') {
            void syncSettings(user);
        }
    };
    window.addEventListener('online', retry);

    const subscription = accountUser$.subscribe({
        next: (current) => {
            user = current;
            void syncSettings(current);
        },
        error: (error) => {
            showError(`Could not restore your sign in: ${error?.message ?? error}`, 10);
            useLocalSettings('local');
        },
    });
    subscription.add(() => window.removeEventListener('online', retry));
    return subscription;
}

import type { User } from 'firebase/auth';
import {
    arrayRemove, arrayUnion, doc, getDocFromServer, getFirestore, setDoc, updateDoc,
    type DocumentReference, type Firestore, type Timestamp,
} from 'firebase/firestore';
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

/** A config shared by the users who know the project, only its owner changes it. */
interface StoredProject {
    ownerId: string;
    config: AppConfig;
    deletedAt?: Timestamp;
}

/**
 * The settings of one user: `users/{uid}` with the ids of the known projects, which are stored in
 * `projects/{projectId}`.
 */
export function createAccountSettings(firestore: Firestore, uid: string): AccountSettings {
    const userDocument = doc(firestore, 'users', uid);
    const projectDocument = (key: string) => doc(firestore, 'projects', key) as DocumentReference<StoredProject>;

    async function readProject(key: string): Promise<StoredProject | undefined> {
        return (await getDocFromServer(projectDocument(key))).data();
    }

    async function readProjects(keys: string[]): Promise<Omit<AppSettings, 'selectedProjectId'>> {
        const projects = await Promise.all(keys.map(async (key) => ({ key, project: await readProject(key) })));
        const firebaseConfigs: Record<string, AppConfig> = {};
        const foreignProjectIds: string[] = [];
        const deletedProjectIds: string[] = [];
        for (const { key, project } of projects) {
            if (project?.deletedAt) {
                deletedProjectIds.push(key);
            } else if (project) {
                firebaseConfigs[key] = project.config;
                if (project.ownerId !== uid) {
                    foreignProjectIds.push(key);
                }
            }
        }
        return {
            firebaseConfigs,
            ...(foreignProjectIds.length > 0 && { foreignProjectIds }),
            ...(deletedProjectIds.length > 0 && { deletedProjectIds }),
        };
    }

    return {
        async read(user) {
            const account = await getDocFromServer(userDocument);
            // a selection may have created the document before, without the profile
            if (user && !account.data()?.createdAt) {
                await createAccount(userDocument, user, account.data()?.selectedProjectId);
            }
            const projects = await readProjects(account.data()?.projectIds ?? []);
            const storedId: string = account.data()?.selectedProjectId ?? '';
            const selectedProjectId = storedId in projects.firebaseConfigs
                ? storedId
                : Object.keys(projects.firebaseConfigs).at(0) ?? '';
            return { selectedProjectId, ...projects };
        },

        async saveProject(key, config) {
            // an emulator only exists on the machine of a developer
            if (!shouldUseEmulator(config.appId)) {
                const stored = await readProject(key);
                const isForeign = !!stored && stored.ownerId !== uid;
                if (!isForeign) {
                    // replaces the whole document, which restores a deleted project
                    // Firestore does not accept undefined
                    await setDoc(projectDocument(key), { ownerId: uid, config: JSON.parse(JSON.stringify(config)) });
                }
                await setDoc(userDocument, { projectIds: arrayUnion(key) }, { merge: true });
                if (isForeign) {
                    return { config: stored.config, deletedAt: stored.deletedAt?.toDate() };
                }
            }
        },

        async removeProject(key) {
            const stored = await readProject(key);
            if (stored?.ownerId === uid) {
                // other users still refer to the project
                await updateDoc(projectDocument(key), { deletedAt: new Date() });
            }
            await setDoc(userDocument, { projectIds: arrayRemove(key) }, { merge: true });
        },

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
        } catch (error) {
            // mostly offline: the sign in is restored, but the server cannot be reached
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

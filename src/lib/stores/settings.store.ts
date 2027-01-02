import json from 'json5';
import { BehaviorSubject } from 'rxjs';
import { EMULATOR_HOSTNAME } from '../utils/app.helper';
import { showError } from './notification.store';
import type { AppConfig, AppSettings, ForeignProject, RemoteSettings } from './settings.type';

export const CONFIG_KEY = 'ltcms-settings';
export const DefaultAppSettings: AppSettings = {
    selectedProjectId: '',
    firebaseConfigs: {
        'demo-lightercms': {
            apiKey: 'default',
            authDomain: `http://${EMULATOR_HOSTNAME}:9099`,
            databaseURL: `http://${EMULATOR_HOSTNAME}:8080`,
            projectId: 'demo-lightercms',
            storageBucket: `http://${EMULATOR_HOSTNAME}:8188`,
            messagingSenderId: 'default',
            appId: `1:2:${EMULATOR_HOSTNAME}:4`
        }
    }
};
export function createSettingsStore() {
    const settings = new BehaviorSubject<AppSettings>(DefaultAppSettings);

    let remote: RemoteSettings | null = null;

    function load(): AppSettings {
        return remote ? structuredClone(settings.getValue()) : loadLocal();
    }

    function loadLocal(): AppSettings {
        const value = localStorage.getItem(CONFIG_KEY);
        try {
            return value && json.parse<AppSettings>(value) || structuredClone(DefaultAppSettings);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            showError(`The saved settings cannot be read, defaults are used: ${reason}`, 10);
            return structuredClone(DefaultAppSettings);
        }
    }

    function save(next: AppSettings): AppSettings {
        settings.next(next);
        if (!remote) {
            localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
        }
        return next;
    }

    /** The settings are published at once, a failed write to the account is reported afterwards. */
    function writeRemote(write: (target: RemoteSettings) => Promise<void>): void {
        if (remote) {
            write(remote).catch((error) => {
                const reason = error instanceof Error ? error.message : String(error);
                showError(`Could not save the settings to your account: ${reason}`, 10);
            });
        }
    }

    function withoutId(ids: string[] | undefined, id: string): string[] {
        return ids?.filter((other) => other !== id) ?? [];
    }

    /** Takes over the stored state of a project which belongs to another owner. */
    function showForeignProject(key: string, { config, deletedAt }: ForeignProject): void {
        const next = load();
        if (deletedAt) {
            delete next.firebaseConfigs[key];
            next.deletedProjectIds = [...withoutId(next.deletedProjectIds, key), key];
            if (next.selectedProjectId === key) {
                next.selectedProjectId = Object.keys(next.firebaseConfigs).at(0) ?? '';
            }
        } else {
            next.firebaseConfigs[key] = config;
            next.foreignProjectIds = [...withoutId(next.foreignProjectIds, key), key];
        }
        save(next);
    }

    return {
        settings$: settings.asObservable(),

        load,

        /** Publishes the settings of an account, changes are written there instead of this browser. */
        useRemote(target: RemoteSettings, next: AppSettings): void {
            remote = target;
            settings.next(next);
        },

        /** Publishes the settings of this browser without writing them back. */
        restore(): AppSettings {
            remote = null;
            const next = load();
            settings.next(next);
            return next;
        },

        anySettings(): boolean {
            return localStorage.getItem(CONFIG_KEY) !== null;
        },

        saveSelectedProjectId(projectId: string): AppSettings {
            const next = load();
            next.selectedProjectId = projectId;
            writeRemote((target) => target.selectProject(projectId));
            return save(next);
        },

        saveFirebaseConfig(config: AppConfig): AppSettings {
            const next = load();

            const key = config.projectId;
            next.firebaseConfigs[key] = config;
            next.selectedProjectId = key;
            writeRemote(async (target) => {
                const foreign = await target.saveProject(key, config);
                // the user may have signed out in the meantime
                if (foreign && remote === target) {
                    showForeignProject(key, foreign);
                }
            });
            writeRemote((target) => target.selectProject(key));

            return save(next);
        },

        removeFirebaseConfig(config: AppConfig): AppSettings {
            const next = load();

            const key = config.projectId;
            delete next.firebaseConfigs[key];
            next.selectedProjectId = Object.keys(next.firebaseConfigs).at(0) ?? '';
            writeRemote((target) => target.removeProject(key));
            writeRemote((target) => target.selectProject(next.selectedProjectId));

            return save(next);
        },
    };
}

export const settingsStore = createSettingsStore();

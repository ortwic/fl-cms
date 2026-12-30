import json from 'json5';
import { BehaviorSubject } from 'rxjs';
import { EMULATOR_HOSTNAME, getProjectKey } from '../utils/app.helper';
import { showError } from './notification.store';
import type { AppConfig, AppSettings } from './settings.type';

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

    function load(): AppSettings {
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
        localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
        return next;
    }

    return {
        settings$: settings.asObservable(),

        load,

        /** Publishes the persisted settings without writing them back. */
        restore(): AppSettings {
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
            return save(next);
        },

        saveFirebaseConfig(config: AppConfig): AppSettings {
            const next = load();

            const key = getProjectKey(config);
            next.firebaseConfigs[key] = config;
            next.selectedProjectId = key;

            return save(next);
        },

        removeFirebaseConfig(config: AppConfig): AppSettings {
            const next = load();

            const key = getProjectKey(config);
            delete next.firebaseConfigs[key];
            next.selectedProjectId = Object.keys(next.firebaseConfigs).at(0) ?? '';

            return save(next);
        },
    };
}

export const settingsStore = createSettingsStore();

import type { FirebaseOptions } from "firebase/app";

export type AppConfig = FirebaseOptions & Required<Pick<FirebaseOptions, 'projectId'>> & {
    customEditRole?: string;
}

export interface AppSettings {
    selectedProjectId: string;
    firebaseConfigs: Record<string, AppConfig>;
}


/** Where the changes of the settings go, if they are not stored in this browser. */
export interface RemoteSettings {
    saveProject(key: string, config: AppConfig): Promise<void>;
    removeProject(key: string): Promise<void>;
    selectProject(key: string): Promise<void>;
}

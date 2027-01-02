import type { FirebaseOptions } from "firebase/app";

export type AppConfig = FirebaseOptions & Required<Pick<FirebaseOptions, 'projectId'>> & {
    customEditRole?: string;
}

export interface AppSettings {
    selectedProjectId: string;
    firebaseConfigs: Record<string, AppConfig>;
    /** Projects of another owner, their config cannot be changed. */
    foreignProjectIds?: string[];
    /** Known projects which their owner has deleted, they have no config anymore. */
    deletedProjectIds?: string[];
}

/** The stored state of a project of another owner. */
export interface ForeignProject {
    config: AppConfig;
    deletedAt?: Date;
}


/** Where the changes of the settings go, if they are not stored in this browser. */
export interface RemoteSettings {
    /** @returns the stored project, if it belongs to another owner and was therefore not changed. */
    saveProject(key: string, config: AppConfig): Promise<ForeignProject | void>;
    removeProject(key: string): Promise<void>;
    selectProject(key: string): Promise<void>;
}

import { setTimeout as wait } from 'node:timers/promises';
import { HttpsError } from 'firebase-functions/v2/https';
import { callAsUser } from './google-api.js';

const FIREBASE_API = 'https://firebase.googleapis.com/v1beta1';
const STORAGE_API = 'https://firebasestorage.googleapis.com/v1beta';
const PAGE_SIZE = '100';
const WEB_APP_NAME = 'Lighter CMS';
const OPERATION_ATTEMPTS = 15;
const OPERATION_DELAY_MS = 2000;

export interface FirebaseProject {
    projectId: string;
    displayName?: string;
}

export interface WebConfig {
    apiKey: string;
    authDomain: string;
    projectId: string;
    appId: string;
    messagingSenderId?: string;
    storageBucket?: string;
}

interface ProjectPage {
    results?: FirebaseProject[];
    nextPageToken?: string;
}

interface WebApp {
    appId: string;
}

interface Operation {
    name: string;
    done?: boolean;
    error?: { message: string };
    response?: WebApp;
}

export async function listFirebaseProjects(googleAccessToken: string): Promise<FirebaseProject[]> {
    const projects: FirebaseProject[] = [];
    const url = new URL(`${FIREBASE_API}/projects`);
    url.searchParams.set('pageSize', PAGE_SIZE);
    let pageToken: string | undefined;
    do {
        if (pageToken) {
            url.searchParams.set('pageToken', pageToken);
        }
        const page = await callAsUser<ProjectPage>(url, { googleAccessToken });
        projects.push(...(page.results ?? []).map(({ projectId, displayName }) => ({ projectId, displayName })));
        pageToken = page.nextPageToken;
    } while (pageToken);
    return projects;
}

async function createWebApp(googleAccessToken: string, projectId: string): Promise<WebApp> {
    let operation = await callAsUser<Operation>(`${FIREBASE_API}/projects/${projectId}/webApps`, {
        googleAccessToken,
        body: { displayName: WEB_APP_NAME },
    });
    for (let attempt = 0; !operation.done && attempt < OPERATION_ATTEMPTS; attempt++) {
        await wait(OPERATION_DELAY_MS);
        operation = await callAsUser<Operation>(`${FIREBASE_API}/${operation.name}`, { googleAccessToken });
    }
    if (!operation.response) {
        throw new HttpsError('unavailable', operation.error?.message ?? 'The web app is still being created, try again.');
    }
    return operation.response;
}

async function findStorageBucket(googleAccessToken: string, projectId: string): Promise<string | undefined> {
    const { buckets = [] } = await callAsUser<{ buckets?: { name: string }[] }>(
        `${STORAGE_API}/projects/${projectId}/buckets`,
        { googleAccessToken },
    );
    const names = buckets.map(({ name }) => name.split('/').at(-1)!);
    const defaultNames = [`${projectId}.firebasestorage.app`, `${projectId}.appspot.com`];
    return names.find((name) => defaultNames.includes(name)) ?? names.at(0);
}

/** The config of the first web app of the project, one is created if there is none. */
export async function readWebConfig(googleAccessToken: string, projectId: string): Promise<WebConfig> {
    const webApps = `${FIREBASE_API}/projects/${projectId}/webApps`;
    const { apps } = await callAsUser<{ apps?: WebApp[] }>(webApps, { googleAccessToken });
    const { appId } = apps?.at(0) ?? await createWebApp(googleAccessToken, projectId);
    const config = await callAsUser<WebConfig>(`${webApps}/${appId}/config`, { googleAccessToken });
    const { apiKey, authDomain, messagingSenderId } = config;
    const storageBucket = await findStorageBucket(googleAccessToken, projectId);
    return { apiKey, authDomain, projectId, appId, messagingSenderId, storageBucket };
}

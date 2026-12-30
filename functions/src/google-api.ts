import { HttpsError, type FunctionsErrorCode } from 'firebase-functions/v2/https';

const FIREBASE_API = 'https://firebase.googleapis.com/v1beta1';
const PAGE_SIZE = '100';
const ERROR_CODES: Record<number, FunctionsErrorCode> = {
    401: 'unauthenticated',
    403: 'permission-denied',
};

export interface FirebaseProject {
    projectId: string;
    displayName?: string;
}

interface ProjectPage {
    results?: FirebaseProject[];
    nextPageToken?: string;
}

/** Calls a Google API on behalf of the user. The token must not appear in errors or logs. */
async function getAsUser<T>(url: URL, googleAccessToken: string): Promise<T> {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${googleAccessToken}` } });
    const body = await response.json();
    if (!response.ok) {
        const message = body?.error?.message ?? `Google API failed with status ${response.status}`;
        throw new HttpsError(ERROR_CODES[response.status] ?? 'internal', message);
    }
    return body as T;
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
        const page = await getAsUser<ProjectPage>(url, googleAccessToken);
        projects.push(...(page.results ?? []).map(({ projectId, displayName }) => ({ projectId, displayName })));
        pageToken = page.nextPageToken;
    } while (pageToken);
    return projects;
}

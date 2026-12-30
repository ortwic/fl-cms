import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { BACKEND_ACCOUNT_ID, grantSigning } from './access.js';
import { listFirebaseProjects, readWebConfig } from './firebase-project.js';
import { authorizeAppDomains, createOwnerToken, findOrCreateUser } from './sign-in.js';

const PROJECT_ID_PATTERN = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

setGlobalOptions({
    region: 'europe-west1',
    // limits the costs, anyone with a Google account may call the functions
    maxInstances: 2,
    serviceAccount: `${BACKEND_ACCOUNT_ID}@`,
});

interface ProjectRequest {
    googleAccessToken?: unknown;
    projectId?: unknown;
}

function requireAccessToken({ googleAccessToken }: ProjectRequest): string {
    if (typeof googleAccessToken !== 'string' || !googleAccessToken) {
        throw new HttpsError('unauthenticated', 'A Google access token is required.');
    }
    return googleAccessToken;
}

// the id becomes part of the URLs of the Google APIs
function requireProjectId({ projectId }: ProjectRequest): string {
    if (typeof projectId !== 'string' || !PROJECT_ID_PATTERN.test(projectId)) {
        throw new HttpsError('invalid-argument', 'A valid project id is required.');
    }
    return projectId;
}

export const listProjects = onCall<ProjectRequest>(async ({ data }) => {
    return { projects: await listFirebaseProjects(requireAccessToken(data ?? {})) };
});

export const connectProject = onCall<ProjectRequest>({ timeoutSeconds: 120 }, async ({ data }) => {
    const googleAccessToken = requireAccessToken(data ?? {});
    const projectId = requireProjectId(data ?? {});
    // first, because it rejects users without access to the project
    await grantSigning(googleAccessToken, projectId);
    const config = await readWebConfig(googleAccessToken, projectId);
    // a project without Firebase Authentication is added nevertheless
    const domainError = await authorizeAppDomains(googleAccessToken, projectId)
        .then(() => undefined, (error: Error) => error.message);
    return { config, domainError };
});

export const createProjectToken = onCall<ProjectRequest>({ timeoutSeconds: 120 }, async ({ data }) => {
    const googleAccessToken = requireAccessToken(data ?? {});
    const projectId = requireProjectId(data ?? {});
    // first, because it rejects users without access to the project
    const account = await grantSigning(googleAccessToken, projectId);
    const uid = await findOrCreateUser(googleAccessToken, projectId);
    return { customToken: await createOwnerToken(account, uid) };
});

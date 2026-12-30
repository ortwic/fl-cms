import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { listFirebaseProjects } from './google-api.js';

setGlobalOptions({
    region: 'europe-west1',
    // limits the costs, anyone with a Google account may call the functions
    maxInstances: 2,
    serviceAccount: 'lighter-cms-backend@',
});

export const listProjects = onCall<{ googleAccessToken?: unknown }>(async (request) => {
    const { googleAccessToken } = request.data ?? {};
    if (typeof googleAccessToken !== 'string' || !googleAccessToken) {
        throw new HttpsError('unauthenticated', 'A Google access token is required.');
    }
    return { projects: await listFirebaseProjects(googleAccessToken) };
});

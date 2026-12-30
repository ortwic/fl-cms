import { setTimeout as wait } from 'node:timers/promises';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { HttpsError } from 'firebase-functions/v2/https';
import { callAsUser } from './google-api.js';

const USER_INFO_API = 'https://openidconnect.googleapis.com/v1/userinfo';
const AUTH_API = 'https://identitytoolkit.googleapis.com/v1';
const AUTH_ADMIN_API = 'https://identitytoolkit.googleapis.com/admin/v2';
/** Where LighterCMS is hosted, the sign in popup of a project works on these domains only. */
const APP_DOMAINS = ['lightercms.web.app', 'ltbetacms.web.app'];
const OWNER_CLAIMS = { role: 'admin', owner: true };
/** A new role takes a while until it is effective. */
const SIGNING_RETRY_DELAYS_MS = [2000, 4000, 8000, 16000];

async function readVerifiedEmail(googleAccessToken: string): Promise<string> {
    const user = await callAsUser<{ email?: string; email_verified?: boolean }>(USER_INFO_API, { googleAccessToken });
    if (!user.email || !user.email_verified) {
        throw new HttpsError('failed-precondition', 'The Google account has no verified e-mail address.');
    }
    return user.email;
}

/** The uid of the user in the project, the user is created if there is none with that e-mail. */
export async function findOrCreateUser(googleAccessToken: string, projectId: string): Promise<string> {
    const email = await readVerifiedEmail(googleAccessToken);
    const project = `${AUTH_API}/projects/${projectId}`;
    const request = { googleAccessToken, quotaProject: projectId };
    const { users } = await callAsUser<{ users?: { localId: string }[] }>(
        `${project}/accounts:lookup`,
        { ...request, body: { email: [email] } },
    );
    const { localId } = users?.at(0) ?? await callAsUser<{ localId: string }>(
        `${project}/accounts`,
        { ...request, body: { email, emailVerified: true } },
    );
    return localId;
}

/** Adds the domains of LighterCMS to the authorized domains of the project, the existing ones are kept. */
export async function authorizeAppDomains(googleAccessToken: string, projectId: string): Promise<void> {
    const url = `${AUTH_ADMIN_API}/projects/${projectId}/config`;
    const request = { googleAccessToken, quotaProject: projectId };
    const { authorizedDomains = [] } = await callAsUser<{ authorizedDomains?: string[] }>(url, request);
    const missing = APP_DOMAINS.filter((domain) => !authorizedDomains.includes(domain));
    if (missing.length > 0) {
        await callAsUser(`${url}?updateMask=authorizedDomains`, {
            ...request,
            method: 'PATCH',
            body: { authorizedDomains: [...authorizedDomains, ...missing] },
        });
    }
}

function getSigner(serviceAccountId: string) {
    const app = getApps().find(({ name }) => name === serviceAccountId)
        ?? initializeApp({ serviceAccountId }, serviceAccountId);
    return getAuth(app);
}

export async function createOwnerToken(serviceAccountId: string, uid: string): Promise<string> {
    let token: string | undefined;
    for (let attempt = 0; !token; attempt++) {
        try {
            token = await getSigner(serviceAccountId).createCustomToken(uid, OWNER_CLAIMS);
        } catch (error) {
            if (attempt >= SIGNING_RETRY_DELAYS_MS.length) {
                console.error(error);
                throw new HttpsError('unavailable', 'The sign in is not ready yet, try again in a few minutes.');
            }
            await wait(SIGNING_RETRY_DELAYS_MS[attempt]);
        }
    }
    return token;
}

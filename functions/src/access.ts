import { HttpsError } from 'firebase-functions/v2/https';
import { callAsUser } from './google-api.js';

const IAM_API = 'https://iam.googleapis.com/v1';
const SIGNER_ROLE = 'roles/iam.serviceAccountTokenCreator';
const ADMIN_SDK_PREFIX = 'firebase-adminsdk-';
/** Keeps conditional role bindings when the policy is written back. */
const POLICY_VERSION = 3;
const PAGE_SIZE = '100';

export const BACKEND_ACCOUNT_ID = 'lightercms-backend';

interface Binding {
    role: string;
    members: string[];
    condition?: object;
}

interface Policy {
    version?: number;
    etag?: string;
    bindings?: Binding[];
}

interface AccountPage {
    accounts?: { email: string }[];
    nextPageToken?: string;
}

async function findAdminSdkAccount(googleAccessToken: string, projectId: string): Promise<string> {
    const url = new URL(`${IAM_API}/projects/${projectId}/serviceAccounts`);
    url.searchParams.set('pageSize', PAGE_SIZE);
    let account: string | undefined;
    let pageToken: string | undefined;
    do {
        if (pageToken) {
            url.searchParams.set('pageToken', pageToken);
        }
        const page = await callAsUser<AccountPage>(url, { googleAccessToken });
        account = page.accounts?.find(({ email }) => email.startsWith(ADMIN_SDK_PREFIX))?.email;
        pageToken = page.nextPageToken;
    } while (!account && pageToken);
    if (!account) {
        throw new HttpsError('failed-precondition', `The project ${projectId} has no Firebase Admin SDK account.`);
    }
    return account;
}

function addSigner(policy: Policy, member: string): Policy {
    const bindings = policy.bindings ?? [];
    const signers = bindings.find(({ role, condition }) => role === SIGNER_ROLE && !condition);
    if (!signers) {
        bindings.push({ role: SIGNER_ROLE, members: [member] });
    } else if (!signers.members.includes(member)) {
        signers.members.push(member);
    }
    return { ...policy, bindings, version: POLICY_VERSION };
}

/**
 * Lets the backend sign tokens of the project and returns the account to sign with.
 * This is also the authorization of the user: the policy is written on every call, even if nothing changes, so that
 * Google rejects a user who may not do it. `testIamPermissions` is not meant for authorization checks.
 */
export async function grantSigning(googleAccessToken: string, projectId: string): Promise<string> {
    const account = await findAdminSdkAccount(googleAccessToken, projectId);
    const resource = `${IAM_API}/projects/${projectId}/serviceAccounts/${account}`;
    const policy = await callAsUser<Policy>(
        `${resource}:getIamPolicy?options.requestedPolicyVersion=${POLICY_VERSION}`,
        { googleAccessToken, body: {} },
    );
    const member = `serviceAccount:${BACKEND_ACCOUNT_ID}@${process.env.GCLOUD_PROJECT}.iam.gserviceaccount.com`;
    await callAsUser(`${resource}:setIamPolicy`, { googleAccessToken, body: { policy: addSigner(policy, member) } });
    return account;
}

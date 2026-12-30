/**
 * Feasibility check (#I7): can a service account of the Lighter CMS project sign a user in to another project,
 * without any key file and without deploying to that project?
 *
 * Run: node scripts/check-delegated-login.ts <backendAccount> <targetAccount> <targetApiKey>
 */
import { execFileSync } from 'node:child_process';

const TOKEN_AUDIENCE = 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';
const SIGNING_API = 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts';
const SIGN_IN_API = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken';
const TEST_UID = 'lighter-cms-feasibility-check';
const TOKEN_LIFETIME_SECONDS = 600;

interface SigningRequest {
    backendAccount: string;
    targetAccount: string;
}

function getAccessToken(account: string): string {
    const args = ['auth', 'print-access-token', `--impersonate-service-account=${account}`];
    return execFileSync('gcloud', args, { encoding: 'utf8' }).trim();
}

async function postJson<T>(url: string, body: object, headers: Record<string, string> = {}): Promise<T> {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) {
        throw new Error(`${response.status} from ${new URL(url).host}: ${text}`);
    }
    return JSON.parse(text) as T;
}

async function signCustomToken({ backendAccount, targetAccount }: SigningRequest): Promise<string> {
    const issuedAt = Math.floor(Date.now() / 1000);
    const claims = {
        iss: targetAccount,
        sub: targetAccount,
        aud: TOKEN_AUDIENCE,
        iat: issuedAt,
        exp: issuedAt + TOKEN_LIFETIME_SECONDS,
        uid: TEST_UID,
    };
    const { signedJwt } = await postJson<{ signedJwt: string }>(
        `${SIGNING_API}/${targetAccount}:signJwt`,
        { payload: JSON.stringify(claims) },
        { Authorization: `Bearer ${getAccessToken(backendAccount)}` },
    );
    return signedJwt;
}

async function signIn(token: string, apiKey: string): Promise<void> {
    await postJson(`${SIGN_IN_API}?key=${apiKey}`, { token, returnSecureToken: true });
}

const [backendAccount, targetAccount, targetApiKey] = process.argv.slice(2);

if (backendAccount && targetAccount && targetApiKey) {
    try {
        const token = await signCustomToken({ backendAccount, targetAccount });
        console.log('1/2 Token signed for the target project.');
        await signIn(token, targetApiKey);
        console.log(`2/2 Signed in. Delete the user "${TEST_UID}" in the target project afterwards.`);
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    }
} else {
    console.error('Usage: node scripts/check-delegated-login.ts <backendAccount> <targetAccount> <targetApiKey>');
    process.exitCode = 1;
}

import { HttpsError, type FunctionsErrorCode } from 'firebase-functions/v2/https';

const ERROR_CODES: Record<number, FunctionsErrorCode> = {
    400: 'failed-precondition',
    401: 'unauthenticated',
    403: 'permission-denied',
    404: 'not-found',
    409: 'aborted',
};

export interface UserRequest {
    googleAccessToken: string;
    /** Sent as POST unless a method is given, without a body the request is a GET. */
    body?: object;
    method?: 'PATCH';
    quotaProject?: string;
}

/** Calls a Google API on behalf of the user. The token must not appear in errors or logs. */
export async function callAsUser<T>(url: string | URL, { googleAccessToken, body, method, quotaProject }: UserRequest): Promise<T> {
    const response = await fetch(url, {
        method: method ?? (body ? 'POST' : 'GET'),
        headers: {
            Authorization: `Bearer ${googleAccessToken}`,
            ...(body && { 'Content-Type': 'application/json' }),
            ...(quotaProject && { 'X-Goog-User-Project': quotaProject }),
        },
        body: body && JSON.stringify(body),
    });
    const result = await response.json().catch(() => undefined);
    if (!response.ok) {
        const message = result?.error?.message ?? `Google API failed with status ${response.status}`;
        throw new HttpsError(ERROR_CODES[response.status] ?? 'internal', message);
    }
    return result as T;
}

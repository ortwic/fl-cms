import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

const ADMIN_ROLE = 'admin';
// null removes the role
const ASSIGNABLE_ROLES = [ADMIN_ROLE, null];
const MAX_USERS = 1000;

initializeApp();

function requireAdmin(request) {
    if (request.auth?.token.role !== ADMIN_ROLE) {
        throw new HttpsError('permission-denied', 'Only admins can manage users.');
    }
}

function toUser({ uid, email, displayName, disabled, customClaims }) {
    return {
        uid,
        email: email ?? null,
        displayName: displayName ?? null,
        disabled,
        role: customClaims?.role ?? null
    };
}

export const listUsers = onCall(async (request) => {
    requireAdmin(request);

    const { users, pageToken } = await getAuth().listUsers(MAX_USERS);
    return { users: users.map(toUser), hasMore: Boolean(pageToken) };
});

export const setUserRole = onCall(async (request) => {
    requireAdmin(request);

    const { uid, role } = request.data ?? {};
    if (typeof uid !== 'string' || !ASSIGNABLE_ROLES.includes(role)) {
        throw new HttpsError('invalid-argument', 'Expected a uid and an assignable role.');
    }
    // otherwise the last admin could lock everybody out
    if (uid === request.auth.uid) {
        throw new HttpsError('failed-precondition', 'You cannot change your own role.');
    }

    const auth = getAuth();
    const { customClaims } = await auth.getUser(uid);
    // setCustomUserClaims replaces all claims, so keep the other ones
    const { role: previousRole, ...otherClaims } = customClaims ?? {};
    await auth.setCustomUserClaims(uid, role ? { ...otherClaims, role } : otherClaims);
});

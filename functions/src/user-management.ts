import type { Auth, UserRecord } from 'firebase-admin/auth';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import type { ManagedUser, RoleAssignment, UserList } from './types/managed-user.type.js';
import { ADMIN_ROLE, EDITOR_ROLE, NO_ROLE } from './types/managed-user.type.js';

// null removes the role
const ASSIGNABLE_ROLES: (string | null)[] = [ADMIN_ROLE, EDITOR_ROLE, NO_ROLE];
const MAX_USERS = 1000;

export class UserManagement {
    constructor(private readonly auth: Auth) {}

    async listUsers(request: CallableRequest): Promise<UserList> {
        this.requireAdmin(request);

        const { users, pageToken } = await this.auth.listUsers(MAX_USERS);
        return {
            users: users.map((user) => this.toManagedUser(user)),
            hasMore: Boolean(pageToken),
        };
    }

    async setUserRole(request: CallableRequest<RoleAssignment>): Promise<void> {
        this.requireAdmin(request);
        this.requireAssignable(request);

        const { uid, role } = request.data;
        const { customClaims } = await this.auth.getUser(uid);
        // setCustomUserClaims replaces all claims, so keep the other ones
        const { role: previousRole, ...otherClaims } = customClaims ?? {};
        const claims = role ? { ...otherClaims, role } : otherClaims;
        await this.auth.setCustomUserClaims(uid, claims);
    }

    private requireAdmin(request: CallableRequest<unknown>) {
        if (request.auth?.token.role !== ADMIN_ROLE) {
            throw new HttpsError('permission-denied', 'Only admins can manage users.');
        }
    }

    private requireAssignable(request: CallableRequest<RoleAssignment>) {
        const { uid, role } = request.data ?? {};
        if (typeof uid !== 'string' || !ASSIGNABLE_ROLES.includes(role)) {
            throw new HttpsError('invalid-argument', 'Expected a uid and an assignable role.');
        }
        // otherwise the last admin could lock everybody out
        if (uid === request.auth?.uid) {
            throw new HttpsError('failed-precondition', 'You cannot change your own role.');
        }
    }

    private toManagedUser({ uid, email, displayName, disabled, customClaims }: UserRecord): ManagedUser {
        return {
            uid,
            email: email ?? null,
            displayName: displayName ?? null,
            disabled,
            role: customClaims?.role ?? null,
        };
    }
}

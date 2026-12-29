export const NO_ROLE = '';
export const EDITOR_ROLE = 'editor';
export const ADMIN_ROLE = 'admin';

export type ManagedUser = {
    uid: string;
    email: string | null;
    displayName: string | null;
    disabled: boolean;
    role: string | null;
};

export type UserList = {
    users: ManagedUser[];
    hasMore: boolean;
};

export type RoleAssignment = {
    uid: string;
    role: string | null;
};

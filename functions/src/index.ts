import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { onCall } from 'firebase-functions/v2/https';
import type { RoleAssignment } from './types/managed-user.type.js';
import { UserManagement } from './user-management.js';

initializeApp();

const userManagement = new UserManagement(getAuth());

export const listUsers = onCall((request) => userManagement.listUsers(request));
export const setUserRole = onCall<RoleAssignment>((request) => userManagement.setUserRole(request));

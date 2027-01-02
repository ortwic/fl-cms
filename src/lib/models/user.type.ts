export interface UserAccount {
    selectedProjectId: string;
    displayName: string;
    email: string;
    photoURL: string;
    createdAt: Date;
    deletedAt?: Date;
}
import { UserRole } from "../enums/UserRole";

export class User {
    public constructor(
        public id: number = 0,
        public name: string = "",
        public lastname: string = "",
        public username: string = "",
        public email: string = "",
        public avatarUrl: string | null = null,
        public passwordHash: string = "",
        public role: UserRole = UserRole.USER,
        public isActive: boolean = true,
        public emailVerifiedAt: Date | null = null,
        public mfaEnabled: boolean = false,
        public mfaSecretEncrypted: string | null = null,
        public createdAt: Date | null = null,
        public authVersion: number = 0,
        public mfaSetupVersion: number = 0,
        public mfaPendingSecretEncrypted: string | null = null
    ) {}
}

export type PublicUser = {
    createdAt?: Date | null;
    id: number;
    name: string;
    lastname: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    role: UserRole;
    emailVerifiedAt: Date | null;
    mfaEnabled: boolean;
};

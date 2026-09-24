import { User } from "../models/User";
import { UserRole } from "../enums/UserRole";

export type CreateUserInput = {
    name: string;
    lastname: string;
    username: string;
    email: string;
    avatarUrl?: string | null;
    passwordHash: string;
    role?: UserRole;
};

export interface IUserRepository {
    create(user: CreateUserInput): Promise<User>;
    findById(id: number): Promise<User | null>;
    findByEmail(email: string): Promise<User | null>;

    existsByEmailOrUsername(
        email: string,
        username: string
    ): Promise<boolean>;

    existsByEmailExcludingUser(
        email: string,
        userId: number
    ): Promise<boolean>;

    existsByUsernameExcludingUser(
        username: string,
        userId: number
    ): Promise<boolean>;

    updateProfile(
        id: number,
        input: {
            name: string;
            lastname: string;
            username: string;
            avatarUrl: string | null;
        }
    ): Promise<boolean>;

    updatePassword(
        id: number,
        passwordHash: string
    ): Promise<boolean>;

    markEmailVerified(id: number): Promise<boolean>;
    deactivate(id: number): Promise<boolean>;

    beginMfaSetup(expected: User, encryptedSecret: string): Promise<boolean>;
    commitMfaChange(expected: User, enabled: boolean, encryptedSecret: string | null, codeHashes: string[], invalidateSessions?: boolean): Promise<boolean>;
    setMfa(
        id: number,
        enabled: boolean,
        encryptedSecret: string | null
    ): Promise<boolean>;

    replaceRecoveryCodes(
        userId: number,
        codeHashes: string[]
    ): Promise<void>;

    consumeRecoveryCode(
        userId: number,
        codeHash: string
    ): Promise<boolean>;
}

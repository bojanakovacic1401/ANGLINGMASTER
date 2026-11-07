import { AccountTokenType } from "../enums/AccountTokenType";

export type AccountTokenRecord = {
    tokenId: number;
    userId: number;
    tokenHash: string;
    tokenType: AccountTokenType;
    expiresAt: Date;
};

export interface IAccountTokenRepository {
    create(userId: number, tokenHash: string, tokenType: AccountTokenType, expiresAt: Date): Promise<void>;
    consume(tokenHash: string, tokenType: AccountTokenType): Promise<AccountTokenRecord | null>;
    revokeActiveForUser(userId: number, tokenType: AccountTokenType): Promise<void>;
    confirmEmailVerification(tokenHash: string): Promise<boolean>;
    cleanupExpired(): Promise<number>;
}

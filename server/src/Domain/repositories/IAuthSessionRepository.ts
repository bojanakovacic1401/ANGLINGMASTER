export type AuthSession = { sessionId: string; userId: number; refreshTokenHash: string; expiresAt: Date; revokedAt: Date | null };
export interface IAuthSessionRepository {
    create(session: AuthSession): Promise<void>;
    findByRefreshTokenHash(hash: string): Promise<AuthSession | null>;
    rotate(sessionId: string, newHash: string, newExpiresAt: Date): Promise<boolean>;
    revokeByRefreshTokenHash(hash: string): Promise<void>;
    revokeAllByUserId(userId: number): Promise<void>;
    cleanupExpired(): Promise<number>;
}

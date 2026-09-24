export type AuthSession = {
    sessionId: string;
    userId: number;
    authVersion: number;
    refreshTokenHash: string;
    ipAddress: string | null;
    userAgent: string | null;
    expiresAt: Date;
    revokedAt: Date | null;
    revokedReason: string | null;
    createdAt: Date;
    lastUsedAt: Date;
};

export type SessionClientContext = {
    ipAddress?: string | null;
    userAgent?: string | null;
};

export type RefreshRotationResult =
    | {
        status: "rotated";
        session: AuthSession;
    }
    | {
        status: "replay";
        sessionId: string;
        userId: number;
    }
    | {
        status: "invalid";
    };

export interface IAuthSessionRepository {
    create(session: AuthSession): Promise<void>;

    findByRefreshTokenHash(
        hash: string
    ): Promise<AuthSession | null>;

    rotateAtomic(
        expectedOldHash: string,
        newHash: string,
        newExpiresAt: Date,
        context?: SessionClientContext
    ): Promise<RefreshRotationResult>;

    listActiveByUserId(
        userId: number
    ): Promise<AuthSession[]>;

    revokeByIdForUser(
        userId: number,
        sessionId: string,
        reason?: string
    ): Promise<boolean>;

    revokeByRefreshTokenHash(
        hash: string,
        reason?: string
    ): Promise<void>;

    revokeAllByUserId(
        userId: number,
        reason?: string
    ): Promise<void>;

    cleanupExpired(): Promise<number>;
}

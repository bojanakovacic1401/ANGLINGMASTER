import { HttpError } from "../../Middleware/errorMiddleware";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    AuthSession,
    IAuthSessionRepository,
    RefreshRotationResult,
    SessionClientContext
} from "../../Domain/repositories/IAuthSessionRepository";

type SessionRow = RowDataPacket & {
    session_id: string;
    user_id: number;
    auth_version: number;
    refresh_token_hash: string;
    ip_address: string | null;
    user_agent: string | null;
    expires_at: Date;
    revoked_at: Date | null;
    revoked_reason: string | null;
    created_at: Date;
    last_used_at: Date;
};

type ReplayRow = RowDataPacket & {
    session_id: string;
    user_id: number;
};

export class AuthSessionRepository implements IAuthSessionRepository {
    public constructor(
        private db: Pool
    ) {}

    public async create(
        session: AuthSession
    ): Promise<void> {
        // The checked credential version must still be current at INSERT time.
        const [result] = await this.db.query<ResultSetHeader>(
            `INSERT INTO user_sessions
             (session_id, user_id, refresh_token_hash, ip_address, user_agent, expires_at,
              revoked_at, revoked_reason, created_at, last_used_at, auth_version)
             SELECT ?, u.user_id, ?, ?, ?, ?, ?, ?, ?, ?, u.auth_version
             FROM users u WHERE u.user_id = ? AND u.auth_version = ?
               AND u.is_active = TRUE AND u.email_verified_at IS NOT NULL`,
            [session.sessionId, session.refreshTokenHash, session.ipAddress, session.userAgent,
             session.expiresAt, session.revokedAt, session.revokedReason, session.createdAt,
             session.lastUsedAt, session.userId, session.authVersion]);
        if (result.affectedRows !== 1) throw new HttpError(401, "Account security settings changed. Sign in again.");
    }

    public async findByRefreshTokenHash(
        hash: string
    ): Promise<AuthSession | null> {
        const [rows] = await this.db.query<SessionRow[]>(
            `${this.sessionSelect()}
             WHERE refresh_token_hash = ?
             LIMIT 1`,
            [hash]
        );

        return rows.length
            ? this.map(rows[0])
            : null;
    }

    /**
     * Atomically consumes one refresh token and replaces it with another.
     *
     * The consumed token hash is retained in user_session_refresh_history.
     * If that hash is ever presented again, the whole logical session family
     * (session_id) is revoked. This closes the classic parallel refresh race.
     */
    public async rotateAtomic(
        expectedOldHash: string,
        newHash: string,
        newExpiresAt: Date,
        context: SessionClientContext = {}
    ): Promise<RefreshRotationResult> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [rows] = await connection.query<SessionRow[]>(
                `${this.sessionSelect()}
                 WHERE refresh_token_hash = ?
                 LIMIT 1
                 FOR UPDATE`,
                [expectedOldHash]
            );

            if (rows.length === 0) {
                const [replayRows] = await connection.query<ReplayRow[]>(
                    `SELECT h.session_id, s.user_id
                     FROM user_session_refresh_history h
                     INNER JOIN user_sessions s
                        ON s.session_id = h.session_id
                     WHERE h.refresh_token_hash = ?
                     LIMIT 1
                     FOR UPDATE`,
                    [expectedOldHash]
                );

                if (replayRows.length === 0) {
                    await connection.commit();
                    return { status: "invalid" };
                }

                const replay = replayRows[0];

                await connection.query<ResultSetHeader>(
                    `UPDATE user_sessions
                     SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP),
                         revoked_reason = 'refresh_replay'
                     WHERE session_id = ?`,
                    [replay.session_id]
                );

                await connection.commit();

                return {
                    status: "replay",
                    sessionId: replay.session_id,
                    userId: replay.user_id
                };
            }

            const current = rows[0];

            if (
                current.revoked_at ||
                current.expires_at.getTime() <= Date.now()
            ) {
                await connection.commit();
                return { status: "invalid" };
            }

            await connection.query<ResultSetHeader>(
                `INSERT INTO user_session_refresh_history
                    (session_id, refresh_token_hash)
                 VALUES (?, ?)`,
                [current.session_id, expectedOldHash]
            );

            const [result] = await connection.query<ResultSetHeader>(
                `UPDATE user_sessions
                 SET refresh_token_hash = ?,
                     expires_at = ?,
                     ip_address = COALESCE(?, ip_address),
                     user_agent = COALESCE(?, user_agent),
                     last_used_at = CURRENT_TIMESTAMP
                 WHERE session_id = ?
                   AND refresh_token_hash = ?
                   AND revoked_at IS NULL
                   AND expires_at > CURRENT_TIMESTAMP`,
                [
                    newHash,
                    newExpiresAt,
                    context.ipAddress ?? null,
                    context.userAgent ?? null,
                    current.session_id,
                    expectedOldHash
                ]
            );

            if (result.affectedRows !== 1) {
                throw new Error("Atomic refresh rotation lost its locked session row.");
            }

            await connection.commit();

            return {
                status: "rotated",
                session: {
                    ...this.map(current),
                    refreshTokenHash: newHash,
                    ipAddress: context.ipAddress ?? current.ip_address,
                    userAgent: context.userAgent ?? current.user_agent,
                    expiresAt: newExpiresAt,
                    lastUsedAt: new Date()
                }
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async listActiveByUserId(
        userId: number
    ): Promise<AuthSession[]> {
        const [rows] = await this.db.query<SessionRow[]>(
            `${this.sessionSelect()}
             WHERE user_id = ?
               AND revoked_at IS NULL
               AND auth_version = (SELECT auth_version FROM users WHERE user_id = ?)
               AND expires_at > CURRENT_TIMESTAMP
             ORDER BY last_used_at DESC, created_at DESC`,
            [userId, userId]
        );

        return rows.map((row) => this.map(row));
    }

    public async revokeByIdForUser(
        userId: number,
        sessionId: string,
        reason = "user_revoked"
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE user_sessions
             SET revoked_at = CURRENT_TIMESTAMP,
                 revoked_reason = ?
             WHERE user_id = ?
               AND session_id = ?
               AND revoked_at IS NULL`,
            [reason, userId, sessionId]
        );

        return result.affectedRows === 1;
    }

    public async revokeByRefreshTokenHash(
        hash: string,
        reason = "logout"
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `UPDATE user_sessions
             SET revoked_at = CURRENT_TIMESTAMP,
                 revoked_reason = ?
             WHERE refresh_token_hash = ?
               AND revoked_at IS NULL`,
            [reason, hash]
        );
    }

    public async revokeAllByUserId(
        userId: number,
        reason = "logout_all"
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `UPDATE user_sessions
             SET revoked_at = CURRENT_TIMESTAMP,
                 revoked_reason = ?
             WHERE user_id = ?
               AND revoked_at IS NULL`,
            [reason, userId]
        );
    }

    public async cleanupExpired(): Promise<number> {
        const [result] = await this.db.query<ResultSetHeader>(
            `DELETE FROM user_sessions
             WHERE expires_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)
                OR revoked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)`
        );

        return result.affectedRows;
    }

    private sessionSelect(): string {
        return `SELECT
            session_id,
            user_id,
            auth_version,
            refresh_token_hash,
            ip_address,
            user_agent,
            expires_at,
            revoked_at,
            revoked_reason,
            created_at,
            last_used_at
        FROM user_sessions`;
    }

    private map(row: SessionRow): AuthSession {
        return {
            sessionId: row.session_id,
            userId: row.user_id,
            authVersion: Number(row.auth_version),
            refreshTokenHash: row.refresh_token_hash,
            ipAddress: row.ip_address,
            userAgent: row.user_agent,
            expiresAt: row.expires_at,
            revokedAt: row.revoked_at,
            revokedReason: row.revoked_reason,
            createdAt: row.created_at,
            lastUsedAt: row.last_used_at
        };
    }
}

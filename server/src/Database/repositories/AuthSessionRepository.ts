import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { AuthSession, IAuthSessionRepository } from "../../Domain/repositories/IAuthSessionRepository";
type SessionRow = RowDataPacket & { session_id: string; user_id: number; refresh_token_hash: string; expires_at: Date; revoked_at: Date | null };
export class AuthSessionRepository implements IAuthSessionRepository {
    public constructor(private db: Pool) {}
    public async create(session: AuthSession): Promise<void> { await this.db.query<ResultSetHeader>(`INSERT INTO user_sessions (session_id, user_id, refresh_token_hash, expires_at, revoked_at) VALUES (?, ?, ?, ?, ?)`, [session.sessionId, session.userId, session.refreshTokenHash, session.expiresAt, session.revokedAt]); }
    public async findByRefreshTokenHash(hash: string): Promise<AuthSession | null> {
        const [rows] = await this.db.query<SessionRow[]>(`SELECT session_id, user_id, refresh_token_hash, expires_at, revoked_at FROM user_sessions WHERE refresh_token_hash = ? LIMIT 1`, [hash]);
        if (!rows.length) return null;
        return { sessionId: rows[0].session_id, userId: rows[0].user_id, refreshTokenHash: rows[0].refresh_token_hash, expiresAt: rows[0].expires_at, revokedAt: rows[0].revoked_at };
    }
    public async rotate(sessionId: string, newHash: string, newExpiresAt: Date): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(`UPDATE user_sessions SET refresh_token_hash = ?, expires_at = ?, last_used_at = CURRENT_TIMESTAMP WHERE session_id = ? AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP`, [newHash, newExpiresAt, sessionId]);
        return result.affectedRows === 1;
    }
    public async revokeByRefreshTokenHash(hash: string): Promise<void> { await this.db.query<ResultSetHeader>(`UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE refresh_token_hash = ? AND revoked_at IS NULL`, [hash]); }
    public async revokeAllByUserId(userId: number): Promise<void> { await this.db.query<ResultSetHeader>(`UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL`, [userId]); }
    public async cleanupExpired(): Promise<number> {
        const [result] = await this.db.query<ResultSetHeader>(`DELETE FROM user_sessions WHERE expires_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY) OR revoked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)`);
        return result.affectedRows;
    }
}

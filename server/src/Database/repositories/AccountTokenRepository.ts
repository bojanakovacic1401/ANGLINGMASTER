import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { AccountTokenType } from "../../Domain/enums/AccountTokenType";
import { AccountTokenRecord, IAccountTokenRepository } from "../../Domain/repositories/IAccountTokenRepository";

type TokenRow = RowDataPacket & { token_id: number; user_id: number; token_hash: string; token_type: AccountTokenType; expires_at: Date };

export class AccountTokenRepository implements IAccountTokenRepository {
    public constructor(private db: Pool) {}

    public async create(userId: number, tokenHash: string, tokenType: AccountTokenType, expiresAt: Date): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `INSERT INTO account_tokens (user_id, token_hash, token_type, expires_at) VALUES (?, ?, ?, ?)`,
            [userId, tokenHash, tokenType, expiresAt]
        );
    }

    public async consume(tokenHash: string, tokenType: AccountTokenType): Promise<AccountTokenRecord | null> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.query<TokenRow[]>(
                `SELECT token_id, user_id, token_hash, token_type, expires_at
                 FROM account_tokens
                 WHERE token_hash = ? AND token_type = ? AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                 LIMIT 1 FOR UPDATE`,
                [tokenHash, tokenType]
            );
            if (!rows.length) {
                await connection.rollback();
                return null;
            }
            await connection.query<ResultSetHeader>(
                `UPDATE account_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_id = ? AND used_at IS NULL`,
                [rows[0].token_id]
            );
            await connection.commit();
            return {
                tokenId: rows[0].token_id,
                userId: rows[0].user_id,
                tokenHash: rows[0].token_hash,
                tokenType: rows[0].token_type,
                expiresAt: rows[0].expires_at
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async revokeActiveForUser(userId: number, tokenType: AccountTokenType): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `UPDATE account_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND token_type = ? AND used_at IS NULL`,
            [userId, tokenType]
        );
    }

    public async cleanupExpired(): Promise<number> {
        const [result] = await this.db.query<ResultSetHeader>(
            `DELETE FROM account_tokens
             WHERE expires_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)
                OR used_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)`
        );
        return result.affectedRows;
    }
}

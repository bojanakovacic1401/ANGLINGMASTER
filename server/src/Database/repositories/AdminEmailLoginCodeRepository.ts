import { Pool, ResultSetHeader } from "mysql2/promise";
import { IAdminEmailLoginCodeRepository } from "../../Domain/repositories/IAdminEmailLoginCodeRepository";

export class AdminEmailLoginCodeRepository implements IAdminEmailLoginCodeRepository {
    public constructor(private db: Pool) {}

    public async replaceActive(
        userId: number,
        codeHash: string,
        expiresAt: Date
    ): Promise<void> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            await connection.query<ResultSetHeader>(
                `DELETE FROM admin_email_login_codes WHERE user_id = ?`,
                [userId]
            );

            await connection.query<ResultSetHeader>(
                `INSERT INTO admin_email_login_codes
                    (user_id, code_hash, expires_at)
                 VALUES (?, ?, ?)`,
                [userId, codeHash, expiresAt]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async consume(
        userId: number,
        codeHash: string
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE admin_email_login_codes
             SET used_at = CURRENT_TIMESTAMP
             WHERE user_id = ?
               AND code_hash = ?
               AND used_at IS NULL
               AND expires_at > CURRENT_TIMESTAMP`,
            [userId, codeHash]
        );

        return result.affectedRows === 1;
    }
    public async revokeForUser(
        userId: number
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `DELETE FROM admin_email_login_codes WHERE user_id = ?`,
            [userId]
        );
    }

}

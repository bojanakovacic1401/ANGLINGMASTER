import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    ConfirmedEmailChange,
    IEmailChangeRepository
} from "../../Domain/repositories/IEmailChangeRepository";

type EmailChangeRow = RowDataPacket & {
    email_change_request_id: number;
    user_id: number;
    new_email: string;
};

type UserEmailRow = RowDataPacket & {
    email: string;
};

export class EmailChangeRepository implements IEmailChangeRepository {
    public constructor(
        private db: Pool
    ) {}

    public async create(
        userId: number,
        tokenHash: string,
        newEmail: string,
        expiresAt: Date
    ): Promise<void> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            await connection.query<ResultSetHeader>(
                `UPDATE email_change_requests
                 SET used_at = CURRENT_TIMESTAMP
                 WHERE user_id = ?
                   AND used_at IS NULL`,
                [userId]
            );

            await connection.query<ResultSetHeader>(
                `INSERT INTO email_change_requests
                    (user_id, token_hash, new_email, expires_at)
                 VALUES (?, ?, ?, ?)`,
                [
                    userId,
                    tokenHash,
                    newEmail,
                    expiresAt
                ]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async confirm(
        tokenHash: string
    ): Promise<ConfirmedEmailChange | null> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [requests] = await connection.query<EmailChangeRow[]>(
                `SELECT
                    email_change_request_id,
                    user_id,
                    new_email
                 FROM email_change_requests
                 WHERE token_hash = ?
                   AND used_at IS NULL
                   AND expires_at > CURRENT_TIMESTAMP
                 LIMIT 1
                 FOR UPDATE`,
                [tokenHash]
            );

            if (!requests.length) {
                await connection.rollback();
                return null;
            }

            const request = requests[0];

            const [users] = await connection.query<UserEmailRow[]>(
                `SELECT email
                 FROM users
                 WHERE user_id = ?
                   AND is_active = TRUE
                 LIMIT 1
                 FOR UPDATE`,
                [request.user_id]
            );

            if (!users.length) {
                await connection.rollback();
                return null;
            }

            const oldEmail = users[0].email;

            const [updatedUser] = await connection.query<ResultSetHeader>(
                `UPDATE users
                 SET email = ?,
                     email_verified_at = CURRENT_TIMESTAMP
                 WHERE user_id = ?
                   AND is_active = TRUE`,
                [
                    request.new_email,
                    request.user_id
                ]
            );

            if (updatedUser.affectedRows !== 1) {
                await connection.rollback();
                return null;
            }

            const [used] = await connection.query<ResultSetHeader>(
                `UPDATE email_change_requests
                 SET used_at = CURRENT_TIMESTAMP
                 WHERE email_change_request_id = ?
                   AND used_at IS NULL`,
                [request.email_change_request_id]
            );

            if (used.affectedRows !== 1) {
                await connection.rollback();
                return null;
            }

            await connection.commit();

            return {
                userId: request.user_id,
                oldEmail,
                newEmail: request.new_email
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async cleanupExpired(): Promise<number> {
        const [result] = await this.db.query<ResultSetHeader>(
            `DELETE FROM email_change_requests
             WHERE expires_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)
                OR used_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 DAY)`
        );

        return result.affectedRows;
    }
}

import { runTransaction } from "../transaction";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    CreateUserInput,
    IUserRepository
} from "../../Domain/repositories/IUserRepository";
import { User } from "../../Domain/models/User";
import { UserRole } from "../../Domain/enums/UserRole";

type UserRow = RowDataPacket & {
    user_id: number;
    name: string;
    lastname: string;
    username: string;
    email: string;
    avatar_url: string | null;
    password_hash: string;
    role: UserRole;
    is_active: number | boolean;
    email_verified_at: Date | null;
    mfa_enabled: number | boolean;
    mfa_secret_encrypted: string | null;
    created_at: Date;
    auth_version: number;
    mfa_setup_version: number;
    mfa_pending_secret_encrypted: string | null;
};

export class UserRepository implements IUserRepository {
    public constructor(
        private db: Pool
    ) {}

    private base(): string {
        return `SELECT
            user_id,
            name,
            lastname,
            username,
            email,
            avatar_url,
            password_hash,
            role,
            is_active,
            email_verified_at,
            mfa_enabled,
            mfa_secret_encrypted,
            auth_version, mfa_setup_version, mfa_pending_secret_encrypted,
            created_at
        FROM users`;
    }

    private map(row: UserRow): User {
        return new User(
            row.user_id,
            row.name,
            row.lastname,
            row.username,
            row.email,
            row.avatar_url,
            row.password_hash,
            row.role,
            Boolean(row.is_active),
            row.email_verified_at,
            Boolean(row.mfa_enabled),
            row.mfa_secret_encrypted,
            row.created_at,
            Number(row.auth_version), Number(row.mfa_setup_version), row.mfa_pending_secret_encrypted
        );
    }

    public async create(
        user: CreateUserInput
    ): Promise<User> {
        const role = user.role ?? UserRole.USER;

        const [result] = await this.db.query<ResultSetHeader>(
            `INSERT INTO users
                (name, lastname, username, email, avatar_url, password_hash, role)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                user.name,
                user.lastname,
                user.username,
                user.email,
                user.avatarUrl ?? null,
                user.passwordHash,
                role
            ]
        );

        return new User(
            result.insertId,
            user.name,
            user.lastname,
            user.username,
            user.email,
            user.avatarUrl ?? null,
            user.passwordHash,
            role,
            true,
            null,
            false,
            null,
            new Date()
        );
    }

    public async findById(
        id: number
    ): Promise<User | null> {
        const [rows] = await this.db.query<UserRow[]>(
            `${this.base()} WHERE user_id = ? LIMIT 1`,
            [id]
        );

        return rows.length
            ? this.map(rows[0])
            : null;
    }

    public async findByEmail(
        email: string
    ): Promise<User | null> {
        const [rows] = await this.db.query<UserRow[]>(
            `${this.base()} WHERE email = ? LIMIT 1`,
            [email]
        );

        return rows.length
            ? this.map(rows[0])
            : null;
    }

    public async existsByEmailOrUsername(
        email: string,
        username: string
    ): Promise<boolean> {
        const [rows] = await this.db.query<RowDataPacket[]>(
            `SELECT user_id
             FROM users
             WHERE email = ? OR username = ?
             LIMIT 1`,
            [email, username]
        );

        return rows.length > 0;
    }

    public async existsByEmailExcludingUser(
        email: string,
        userId: number
    ): Promise<boolean> {
        const [rows] = await this.db.query<RowDataPacket[]>(
            `SELECT user_id
             FROM users
             WHERE email = ?
               AND user_id <> ?
             LIMIT 1`,
            [email, userId]
        );

        return rows.length > 0;
    }

    public async existsByUsernameExcludingUser(
        username: string,
        userId: number
    ): Promise<boolean> {
        const [rows] = await this.db.query<RowDataPacket[]>(
            `SELECT user_id
             FROM users
             WHERE username = ?
               AND user_id <> ?
             LIMIT 1`,
            [username, userId]
        );

        return rows.length > 0;
    }

    public async updateProfile(
        id: number,
        input: {
            name: string;
            lastname: string;
            username: string;
            avatarUrl: string | null;
        }
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE users
             SET name = ?,
                 lastname = ?,
                 username = ?,
                 avatar_url = ?
             WHERE user_id = ?
               AND is_active = TRUE`,
            [
                input.name,
                input.lastname,
                input.username,
                input.avatarUrl,
                id
            ]
        );

        return result.affectedRows === 1;
    }

    public async updatePassword(
        id: number,
        passwordHash: string
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE users
             SET password_hash = ?, auth_version = auth_version + 1
             WHERE user_id = ?
               AND is_active = TRUE`,
            [passwordHash, id]
        );

        return result.affectedRows === 1;
    }

    public async markEmailVerified(
        id: number
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE users
             SET email_verified_at = COALESCE(
                 email_verified_at,
                 CURRENT_TIMESTAMP
             )
             WHERE user_id = ? AND is_active = TRUE`,
            [id]
        );

        return result.affectedRows === 1;
    }

    public async deactivate(
        id: number
    ): Promise<boolean> {
        return runTransaction(this.db, async connection => {
            const [rows] = await connection.query<RowDataPacket[]>(
                "SELECT user_id FROM users WHERE user_id = ? AND is_active = TRUE FOR UPDATE", [id]);
            if (!rows.length) return false;
            await connection.query(`UPDATE users SET is_active = FALSE, deactivated_at = CURRENT_TIMESTAMP,
                auth_version = auth_version + 1 WHERE user_id = ?`, [id]);
            await connection.query("UPDATE account_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND used_at IS NULL", [id]);
            await connection.query("UPDATE email_change_requests SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND used_at IS NULL", [id]);
            await connection.query("UPDATE b2b_invitations SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND used_at IS NULL", [id]);
            await connection.query("DELETE FROM admin_email_login_codes WHERE user_id = ?", [id]);
            await connection.query(`UPDATE user_sessions SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP),
                revoked_reason = 'account_deactivated' WHERE user_id = ? AND revoked_at IS NULL`, [id]);
            return true;
        });
    }

    public async beginMfaSetup(expected: User, encryptedSecret: string): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE users SET mfa_pending_secret_encrypted = ?, mfa_setup_version = mfa_setup_version + 1
             WHERE user_id = ? AND is_active = TRUE AND mfa_enabled = FALSE
               AND auth_version = ? AND mfa_setup_version = ?`,
            [encryptedSecret, expected.id, expected.authVersion, expected.mfaSetupVersion]);
        return result.affectedRows === 1;
    }

    /** Active MFA and its recovery codes are committed as a single versioned state. */
    public async commitMfaChange(expected: User, enabled: boolean, encryptedSecret: string | null, codeHashes: string[], invalidateSessions = true): Promise<boolean> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.query<UserRow[]>(`${this.base()} WHERE user_id = ? FOR UPDATE`, [expected.id]);
            const current = rows[0];
            if (!current || !current.is_active || Number(current.auth_version) !== expected.authVersion ||
                Number(current.mfa_setup_version) !== expected.mfaSetupVersion || Boolean(current.mfa_enabled) !== expected.mfaEnabled ||
                current.mfa_secret_encrypted !== expected.mfaSecretEncrypted || current.mfa_pending_secret_encrypted !== expected.mfaPendingSecretEncrypted) {
                await connection.rollback(); return false;
            }
            await connection.query(
                `UPDATE users SET mfa_enabled = ?, mfa_secret_encrypted = ?, mfa_pending_secret_encrypted = NULL,
                 mfa_setup_version = mfa_setup_version + 1, auth_version = auth_version + ? WHERE user_id = ?`,
                [enabled, encryptedSecret, invalidateSessions ? 1 : 0, expected.id]);
            await connection.query('DELETE FROM mfa_recovery_codes WHERE user_id = ?', [expected.id]);
            for (const hash of codeHashes) await connection.query('INSERT INTO mfa_recovery_codes(user_id, code_hash) VALUES (?, ?)', [expected.id, hash]);
            await connection.commit(); return true;
        } catch (error) { await connection.rollback(); throw error; }
        finally { connection.release(); }
    }

    public async setMfa(
        id: number,
        enabled: boolean,
        encryptedSecret: string | null
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE users
             SET mfa_enabled = ?,
                 mfa_secret_encrypted = ?, mfa_pending_secret_encrypted = NULL,
                 auth_version = auth_version + 1, mfa_setup_version = mfa_setup_version + 1
             WHERE user_id = ?
               AND is_active = TRUE`,
            [
                enabled,
                encryptedSecret,
                id
            ]
        );

        return result.affectedRows === 1;
    }

    public async replaceRecoveryCodes(
        userId: number,
        codeHashes: string[]
    ): Promise<void> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            await connection.query<ResultSetHeader>(
                `DELETE FROM mfa_recovery_codes
                 WHERE user_id = ?`,
                [userId]
            );

            for (const hash of codeHashes) {
                await connection.query<ResultSetHeader>(
                    `INSERT INTO mfa_recovery_codes
                        (user_id, code_hash)
                     VALUES (?, ?)`,
                    [userId, hash]
                );
            }

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async consumeRecoveryCode(
        userId: number,
        codeHash: string
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE mfa_recovery_codes
             SET used_at = CURRENT_TIMESTAMP
             WHERE user_id = ?
               AND code_hash = ?
               AND used_at IS NULL`,
            [userId, codeHash]
        );

        return result.affectedRows === 1;
    }
}

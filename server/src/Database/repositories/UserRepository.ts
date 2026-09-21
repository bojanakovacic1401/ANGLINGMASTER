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
            row.created_at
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
             SET password_hash = ?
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
             WHERE user_id = ?`,
            [id]
        );

        return result.affectedRows === 1;
    }

    public async deactivate(
        id: number
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE users
             SET is_active = FALSE,
                 deactivated_at = CURRENT_TIMESTAMP
             WHERE user_id = ?
               AND is_active = TRUE`,
            [id]
        );

        return result.affectedRows === 1;
    }

    public async setMfa(
        id: number,
        enabled: boolean,
        encryptedSecret: string | null
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE users
             SET mfa_enabled = ?,
                 mfa_secret_encrypted = ?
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

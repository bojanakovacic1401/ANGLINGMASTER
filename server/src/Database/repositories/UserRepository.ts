import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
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
    created_at: Date;
};

export class UserRepository implements IUserRepository {
    public constructor(private db: Pool) {}

    public async create(user: CreateUserInput): Promise<User> {
        const role = user.role ?? UserRole.USER;

        const [result] = await this.db.query<ResultSetHeader>(
            `
            INSERT INTO users
                (name, lastname, username, email, avatar_url, password_hash, role)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            `,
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
            new Date()
        );
    }

    public async findById(id: number): Promise<User | null> {
        const [rows] = await this.db.query<UserRow[]>(
            `
            SELECT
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
                created_at
            FROM users
            WHERE user_id = ?
            LIMIT 1
            `,
            [id]
        );

        return rows.length === 0 ? null : this.mapRowToUser(rows[0]);
    }

    public async findByEmail(email: string): Promise<User | null> {
        const [rows] = await this.db.query<UserRow[]>(
            `
            SELECT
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
                created_at
            FROM users
            WHERE email = ?
            LIMIT 1
            `,
            [email]
        );

        return rows.length === 0 ? null : this.mapRowToUser(rows[0]);
    }

    public async existsByEmailOrUsername(
        email: string,
        username: string
    ): Promise<boolean> {
        const [rows] = await this.db.query<RowDataPacket[]>(
            `
            SELECT user_id
            FROM users
            WHERE email = ? OR username = ?
            LIMIT 1
            `,
            [email, username]
        );

        return rows.length > 0;
    }

    private mapRowToUser(row: UserRow): User {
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
            row.created_at
        );
    }
}

import bcrypt from "bcryptjs";
import {
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import { createInterface } from "node:readline/promises";
import {
    stdin as input,
    stdout as output
} from "node:process";
import { db } from "../config/db";
import { env } from "../config/env";

type ExistingUserRow = RowDataPacket & {
    user_id: number;
    email: string;
    username: string;
};

const EMAIL_PATTERN =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function main(): Promise<void> {
    if (env.NODE_ENV === "production") {
        throw new Error(
            "create-admin is disabled in production."
        );
    }

    const rl = createInterface({
        input,
        output
    });

    try {
        console.log("");
        console.log("=== AnglingMaster Local Admin ===");
        console.log("");

        const email = (
            await rl.question("Email: ")
        )
            .trim()
            .toLowerCase();

        const password =
            await rl.question("Password: ");

        if (
            !EMAIL_PATTERN.test(email) ||
            email.length > 120
        ) {
            throw new Error(
                "Invalid email address."
            );
        }

        if (
            password.length < 12 ||
            Buffer.byteLength(
                password,
                "utf8"
            ) > 72
        ) {
            throw new Error(
                "Password must contain at least 12 characters and at most 72 UTF-8 bytes."
            );
        }

        const passwordHash =
            await bcrypt.hash(
                password,
                12
            );

        const [existingRows] =
            await db.query<ExistingUserRow[]>(
                `SELECT
                    user_id,
                    email,
                    username
                 FROM users
                 WHERE email = ?
                 LIMIT 1`,
                [email]
            );

        const connection =
            await db.getConnection();

        try {
            await connection.beginTransaction();

            let userId: number;
            let username: string;

            const existing =
                existingRows[0];

            if (existing) {
                userId = existing.user_id;
                username = existing.username;

                await connection.query<ResultSetHeader>(
                    `UPDATE users
                     SET
                        password_hash = ?,
                        role = 'admin',
                        is_active = TRUE,
                        deactivated_at = NULL,
                        email_verified_at =
                            COALESCE(
                                email_verified_at,
                                CURRENT_TIMESTAMP
                            ),
                        mfa_enabled = FALSE,
                        mfa_secret_encrypted = NULL
                     WHERE user_id = ?`,
                    [
                        passwordHash,
                        userId
                    ]
                );

                console.log("");
                console.log(
                    "Existing user upgraded to admin."
                );
            } else {
                username =
                    `local_admin_${Date.now().toString(36)}`;

                const [result] =
                    await connection.query<ResultSetHeader>(
                        `INSERT INTO users (
                            name,
                            lastname,
                            username,
                            email,
                            password_hash,
                            role,
                            is_active,
                            deactivated_at,
                            email_verified_at,
                            mfa_enabled,
                            mfa_secret_encrypted
                        )
                        VALUES (
                            ?,
                            ?,
                            ?,
                            ?,
                            ?,
                            'admin',
                            TRUE,
                            NULL,
                            CURRENT_TIMESTAMP,
                            FALSE,
                            NULL
                        )`,
                        [
                            "Local",
                            "Admin",
                            username,
                            email,
                            passwordHash
                        ]
                    );

                userId = result.insertId;

                console.log("");
                console.log(
                    "New local admin created."
                );
            }

            /*
             * Remove old sessions because their JWT/session
             * state may contain the previous role.
             */
            await connection.query<ResultSetHeader>(
                `DELETE FROM user_sessions
                 WHERE user_id = ?`,
                [userId]
            );

            /*
             * Local development admin intentionally starts
             * without MFA when DEV_ADMIN_BYPASS=true.
             */
            await connection.query<ResultSetHeader>(
                `DELETE FROM mfa_recovery_codes
                 WHERE user_id = ?`,
                [userId]
            );

            /*
             * Old verification/reset tokens are no longer
             * useful for this local admin.
             */
            await connection.query<ResultSetHeader>(
                `DELETE FROM account_tokens
                 WHERE user_id = ?`,
                [userId]
            );

            await connection.commit();

            console.log("");
            console.log("==============================");
            console.log("ADMIN READY");
            console.log("==============================");
            console.log(`Email:    ${email}`);
            console.log(`Username: ${username}`);
            console.log(`User ID:  ${userId}`);
            console.log("");
            console.log(
                "Login at: http://localhost:5173/prijava"
            );
            console.log(
                "Admin:    http://localhost:5173/admin"
            );
            console.log("");
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } finally {
        rl.close();
    }
}

main()
    .catch((error: unknown) => {
        console.error("");
        console.error(
            "Failed to create local admin:"
        );

        console.error(
            error instanceof Error
                ? error.message
                : error
        );

        process.exitCode = 1;
    })
    .finally(async () => {
        await db.end();
    });
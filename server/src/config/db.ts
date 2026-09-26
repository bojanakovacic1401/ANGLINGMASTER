import type { PoolConnection as CorePoolConnection } from "mysql2";
import {
    createPool,
    RowDataPacket
} from "mysql2/promise";
import { env } from "./env";

const UTC_SESSION_TIME_ZONE = "+00:00";

type DatabaseClockRow = RowDataPacket & {
    session_time_zone: string;
    utc_offset_seconds: number | string;
};

export type DatabaseClockStatus = {
    sessionTimeZone: string;
    utcOffsetSeconds: number;
};

export const db = createPool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    waitForConnections: true,
    connectionLimit: env.DB_CONNECTION_LIMIT,
    queueLimit: env.DB_QUEUE_LIMIT,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    decimalNumbers: false,
    // Aiven's service URI uses ssl-mode=REQUIRED. In showcase/production mode
    // require encrypted transport without certificate verification, matching
    // MySQL SSL REQUIRED semantics. For a final production launch, prefer a
    // verified CA/identity mode and configure Aiven's project CA certificate.
    ssl: env.DB_SSL_MODE === "required"
        ? { rejectUnauthorized: false }
        : undefined,
    // mysql2 uses this when converting JS Date values to/from SQL. It does not
    // change MySQL's own per-connection time_zone, which is set below.
    timezone: "Z"
});

/**
 * TIMESTAMP values are converted by MySQL using the connection's session
 * time_zone before mysql2 parses them. Keep every pooled connection in UTC so
 * SQL CURRENT_TIMESTAMP and JavaScript Date/Date.now() describe the same
 * instant. The offset form works even when MySQL time-zone tables are absent.
 */
db.pool.on(
    "connection",
    (connection: CorePoolConnection) => {
        connection.query(
            `SET SESSION time_zone = '${UTC_SESSION_TIME_ZONE}'`,
            (error) => {
                if (!error) {
                    return;
                }

                // Never leave a connection with an unknown clock in the pool.
                // Queries queued behind this SET will fail after destruction
                // instead of being allowed to make time-sensitive decisions.
                console.error(
                    "Failed to force MySQL session time zone to UTC.",
                    error
                );
                connection.destroy();
            }
        );
    }
);

export async function getDatabaseClockStatus(): Promise<DatabaseClockStatus> {
    const [rows] = await db.query<DatabaseClockRow[]>(
        `SELECT
            @@session.time_zone AS session_time_zone,
            TIMESTAMPDIFF(
                SECOND,
                UTC_TIMESTAMP(),
                CURRENT_TIMESTAMP
            ) AS utc_offset_seconds`
    );

    const row = rows[0];
    if (!row) {
        throw new Error("Could not read the MySQL session clock.");
    }

    return {
        sessionTimeZone: String(row.session_time_zone),
        utcOffsetSeconds: Number(row.utc_offset_seconds)
    };
}

/** Refuse startup if the application connection is not explicitly UTC. */
export async function assertDatabaseUtcSession(): Promise<DatabaseClockStatus> {
    const status = await getDatabaseClockStatus();

    if (
        status.sessionTimeZone !== UTC_SESSION_TIME_ZONE ||
        !Number.isFinite(status.utcOffsetSeconds) ||
        status.utcOffsetSeconds !== 0
    ) {
        throw new Error(
            "MySQL session time zone must be +00:00 " +
            `(received ${status.sessionTimeZone}, offset ${status.utcOffsetSeconds}s).`
        );
    }

    return status;
}

export type Database = typeof db;

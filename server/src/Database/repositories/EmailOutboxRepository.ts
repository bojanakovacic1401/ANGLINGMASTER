import { randomUUID } from "crypto";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    EmailOutboxStatus,
    EmailTemplate
} from "../../Domain/enums/Email";
import {
    CreateEmailOutboxInput,
    EmailOutboxRecord,
    IEmailOutboxRepository
} from "../../Domain/repositories/IEmailOutboxRepository";

type EmailOutboxRow = RowDataPacket & {
    email_outbox_id: number;
    recipient: string;
    template: EmailTemplate;
    encrypted_payload: string;
    dedupe_key: string;
    status: EmailOutboxStatus;
    attempts: number;
    max_attempts: number;
    provider_message_id: string | null;
    next_attempt_at: Date;
    locked_at: Date | null;
    locked_by: string | null;
    last_error: string | null;
    sent_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

export class EmailOutboxRepository implements IEmailOutboxRepository {
    public constructor(private db: Pool) {}

    public async enqueue(
        input: CreateEmailOutboxInput
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            INSERT INTO email_outbox
            (
                recipient,
                template,
                encrypted_payload,
                dedupe_key,
                status,
                max_attempts
            )
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                email_outbox_id = email_outbox_id
            `,
            [
                input.recipient,
                input.template,
                input.encryptedPayload,
                input.dedupeKey,
                EmailOutboxStatus.PENDING,
                input.maxAttempts ?? 8
            ]
        );
    }

    public async claimNext(
        _workerId: string = randomUUID()
    ): Promise<EmailOutboxRecord | null> {
        const leaseToken = randomUUID();
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();
            await connection.query(
                `UPDATE email_outbox SET status = 'failed', locked_at = NULL, locked_by = NULL,
                 last_error = 'Delivery interrupted on the last attempt. Verify provider delivery before retrying.'
                 WHERE attempts >= max_attempts AND
                   (status = 'pending' OR (status = 'processing' AND (locked_at IS NULL OR locked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE))))`);


            const [rows] = await connection.query<EmailOutboxRow[]>(
                `
                SELECT
                    email_outbox_id,
                    recipient,
                    template,
                    encrypted_payload,
                    dedupe_key,
                    status,
                    attempts,
                    max_attempts,
                    provider_message_id,
                    next_attempt_at,
                    locked_at,
                    locked_by,
                    last_error,
                    sent_at,
                    created_at,
                    updated_at
                FROM email_outbox
                WHERE
                    (
                        status = ?
                        OR (
                            status = ?
                            AND (locked_at IS NULL OR locked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE))
                        )
                    )
                    AND next_attempt_at <= CURRENT_TIMESTAMP
                    AND attempts < max_attempts
                ORDER BY email_outbox_id ASC
                LIMIT 1
                FOR UPDATE SKIP LOCKED
                `,
                [
                    EmailOutboxStatus.PENDING,
                    EmailOutboxStatus.PROCESSING
                ]
            );

            if (rows.length === 0) {
                await connection.commit();
                return null;
            }

            const row = rows[0];
            const attempts = row.attempts + 1;

            await connection.query<ResultSetHeader>(
                `
                UPDATE email_outbox
                SET status = ?,
                    attempts = ?,
                    locked_at = CURRENT_TIMESTAMP,
                    locked_by = ?,
                    last_error = NULL
                WHERE email_outbox_id = ?
                `,
                [
                    EmailOutboxStatus.PROCESSING,
                    attempts,
                    leaseToken,
                    row.email_outbox_id
                ]
            );

            await connection.commit();

            return this.map({
                ...row,
                status: EmailOutboxStatus.PROCESSING,
                attempts,
                locked_at: new Date(),
                locked_by: leaseToken,
                last_error: null
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async markSent(
        id: number,
        providerMessageId: string | null,
        leaseToken: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE email_outbox
            SET status = ?,
                provider_message_id = ?,
                sent_at = CURRENT_TIMESTAMP,
                locked_at = NULL,
                locked_by = NULL,
                last_error = NULL
            WHERE email_outbox_id = ? AND status = 'processing' AND locked_by = ?
            `,
            [
                EmailOutboxStatus.SENT,
                providerMessageId,
                id, leaseToken
            ]
        );
    }

    public async markForRetry(
        id: number,
        error: string,
        nextAttemptAt: Date,
        leaseToken: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE email_outbox
            SET status = ?,
                next_attempt_at = ?,
                locked_at = NULL,
                locked_by = NULL,
                last_error = ?
            WHERE email_outbox_id = ? AND status = 'processing' AND locked_by = ?
            `,
            [
                EmailOutboxStatus.PENDING,
                nextAttemptAt,
                error.slice(0, 500),
                id, leaseToken
            ]
        );
    }

    public async markFailed(
        id: number,
        error: string,
        leaseToken: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE email_outbox
            SET status = ?,
                locked_at = NULL,
                locked_by = NULL,
                last_error = ?
            WHERE email_outbox_id = ? AND status = 'processing' AND locked_by = ?
            `,
            [
                EmailOutboxStatus.FAILED,
                error.slice(0, 500),
                id, leaseToken
            ]
        );
    }

    private map(row: EmailOutboxRow): EmailOutboxRecord {
        return {
            id: row.email_outbox_id,
            recipient: row.recipient,
            template: row.template,
            encryptedPayload: row.encrypted_payload,
            dedupeKey: row.dedupe_key,
            status: row.status,
            attempts: row.attempts,
            maxAttempts: row.max_attempts,
            providerMessageId: row.provider_message_id,
            nextAttemptAt: row.next_attempt_at,
            lockedAt: row.locked_at,
            lockedBy: row.locked_by,
            lastError: row.last_error,
            sentAt: row.sent_at,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }
}

import {
    Pool,
    PoolConnection,
    ResultSetHeader
} from "mysql2/promise";

export type FiscalQueueConnection = Pool | PoolConnection;

export async function enqueueFiscalSaleJob(
    connection: FiscalQueueConnection,
    orderId: number,
    options: { manualRetry?: boolean } = {}
): Promise<void> {
    const idempotencyKey = `sale-order-${orderId}`;

    await connection.query<ResultSetHeader>(
        `
        INSERT INTO fiscal_jobs
        (
            order_id,
            job_type,
            idempotency_key,
            status,
            next_attempt_at
        )
        VALUES (?, 'sale', ?, 'pending', CURRENT_TIMESTAMP)
        ON DUPLICATE KEY UPDATE
            next_attempt_at = CASE
                WHEN status IN ('done', 'processing') THEN next_attempt_at
                ELSE CURRENT_TIMESTAMP
            END,
            status = CASE
                WHEN status IN ('done', 'processing') THEN status
                ELSE 'pending'
            END
        `,
        [orderId, idempotencyKey]
    );
    if (options.manualRetry) {
        // Explicit operator recovery only. Never steal an active lease or
        // reopen a completed job; its business idempotency key stays intact.
        // Preserve failure history while the existing retry budget is usable.
        await connection.query(
            `UPDATE fiscal_jobs SET attempts = CASE WHEN attempts >= max_attempts THEN 0 ELSE attempts END, status = 'pending',
                next_attempt_at = CURRENT_TIMESTAMP, locked_at = NULL,
                locked_by = NULL, last_error = NULL
             WHERE idempotency_key = ? AND status <> 'done'
               AND (status <> 'processing' OR locked_at IS NULL
                    OR locked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE))`,
            [idempotencyKey]
        );
    }

}

export async function enqueueFiscalRefundJob(
    connection: FiscalQueueConnection,
    orderId: number,
    refundId: number,
    options: { manualRetry?: boolean } = {}
): Promise<void> {
    const idempotencyKey = `refund-${refundId}`;

    await connection.query<ResultSetHeader>(
        `
        INSERT INTO fiscal_refund_jobs
        (
            order_id,
            refund_id,
            idempotency_key,
            status,
            next_attempt_at
        )
        VALUES (?, ?, ?, 'pending', CURRENT_TIMESTAMP)
        ON DUPLICATE KEY UPDATE
            next_attempt_at = CASE
                WHEN status IN ('done', 'processing') THEN next_attempt_at
                ELSE CURRENT_TIMESTAMP
            END,
            status = CASE
                WHEN status IN ('done', 'processing') THEN status
                ELSE 'pending'
            END
        `,
        [orderId, refundId, idempotencyKey]
    );
    if (options.manualRetry) {
        // Explicit operator recovery only. Never steal an active lease or
        // reopen a completed job; its business idempotency key stays intact.
        // Preserve failure history while the existing retry budget is usable.
        await connection.query(
            `UPDATE fiscal_refund_jobs SET attempts = CASE WHEN attempts >= max_attempts THEN 0 ELSE attempts END, status = 'pending',
                next_attempt_at = CURRENT_TIMESTAMP, locked_at = NULL,
                locked_by = NULL, last_error = NULL
             WHERE idempotency_key = ? AND status <> 'done'
               AND (status <> 'processing' OR locked_at IS NULL
                    OR locked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE))`,
            [idempotencyKey]
        );
    }

}

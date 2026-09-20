import {
    Pool,
    PoolConnection,
    ResultSetHeader
} from "mysql2/promise";

export type FiscalQueueConnection = Pool | PoolConnection;

export async function enqueueFiscalSaleJob(
    connection: FiscalQueueConnection,
    orderId: number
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
}

export async function enqueueFiscalRefundJob(
    connection: FiscalQueueConnection,
    orderId: number,
    refundId: number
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
}

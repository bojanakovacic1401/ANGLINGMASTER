import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import { PaymentStatus } from "../../Domain/enums/OrderStatus";
import { RefundStatus } from "../../Domain/enums/AccountTokenType";
import {
    IPaymentRepository,
    PaymentRecord
} from "../../Domain/repositories/IPaymentRepository";

type PaymentRow = RowDataPacket & {
    payment_id: number;
    order_id: number;
    provider: string;
    provider_payment_id: string | null;
    provider_order_reference: string | null;
    idempotency_key: string;
    amount: string;
    currency: string;
    status: PaymentStatus;
    checkout_url: string | null;
    checkout_json: string | Record<string, unknown> | null;
    failure_reason: string | null;
    paid_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

export class PaymentRepository implements IPaymentRepository {
    public constructor(private db: Pool) {}

    public async create(input: {
        orderId: number;
        provider: string;
        idempotencyKey: string;
        amount: string;
        currency: string;
        status: PaymentStatus;
    }): Promise<PaymentRecord> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            INSERT INTO payments
            (
                order_id,
                provider,
                idempotency_key,
                amount,
                currency,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?)
            `,
            [
                input.orderId,
                input.provider,
                input.idempotencyKey,
                input.amount,
                input.currency,
                input.status
            ]
        );

        const created = await this.findById(result.insertId);

        if (!created) {
            throw new Error("Created payment could not be loaded.");
        }

        return created;
    }

    public async findById(
        paymentId: number
    ): Promise<PaymentRecord | null> {
        const [rows] = await this.db.query<PaymentRow[]>(
            `${this.baseSelect()}
             WHERE payment_id = ?
             LIMIT 1`,
            [paymentId]
        );

        return rows.length ? this.mapRow(rows[0]) : null;
    }

    public async findByOrderId(
        orderId: number
    ): Promise<PaymentRecord | null> {
        const [rows] = await this.db.query<PaymentRow[]>(
            `${this.baseSelect()}
             WHERE order_id = ?
             ORDER BY payment_id DESC
             LIMIT 1`,
            [orderId]
        );

        return rows.length ? this.mapRow(rows[0]) : null;
    }

    public async findByIdempotencyKey(
        idempotencyKey: string
    ): Promise<PaymentRecord | null> {
        const [rows] = await this.db.query<PaymentRow[]>(
            `${this.baseSelect()}
             WHERE idempotency_key = ?
             LIMIT 1`,
            [idempotencyKey]
        );

        return rows.length ? this.mapRow(rows[0]) : null;
    }

    public async findByProviderPaymentId(
        provider: string,
        providerPaymentId: string
    ): Promise<PaymentRecord | null> {
        const [rows] = await this.db.query<PaymentRow[]>(
            `${this.baseSelect()}
             WHERE provider = ?
               AND provider_payment_id = ?
             LIMIT 1`,
            [provider, providerPaymentId]
        );

        return rows.length ? this.mapRow(rows[0]) : null;
    }

    public async findByProviderOrderReference(
        provider: string,
        providerOrderReference: string
    ): Promise<PaymentRecord | null> {
        const [rows] = await this.db.query<PaymentRow[]>(
            `${this.baseSelect()}
             WHERE provider = ?
               AND provider_order_reference = ?
             LIMIT 1`,
            [provider, providerOrderReference]
        );

        return rows.length ? this.mapRow(rows[0]) : null;
    }

    public async setProviderOrderReference(
        paymentId: number,
        providerOrderReference: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE payments
            SET provider_order_reference = ?
            WHERE payment_id = ?
              AND provider_order_reference IS NULL
            `,
            [providerOrderReference, paymentId]
        );
    }

    public async attachCheckout(
        paymentId: number,
        providerPaymentId: string | null,
        checkoutUrl: string | null,
        checkoutJson: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE payments
            SET provider_payment_id = COALESCE(?, provider_payment_id),
                checkout_url = ?,
                checkout_json = CAST(? AS JSON),
                failure_reason = NULL
            WHERE payment_id = ?
            `,
            [
                providerPaymentId,
                checkoutUrl,
                checkoutJson,
                paymentId
            ]
        );
    }

    public async attachProviderPaymentId(
        paymentId: number,
        providerPaymentId: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE payments
            SET provider_payment_id = ?
            WHERE payment_id = ?
              AND provider_payment_id IS NULL
            `,
            [providerPaymentId, paymentId]
        );
    }

    public async updateStatus(
        paymentId: number,
        status: PaymentStatus,
        failureReason: string | null = null
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE payments
            SET status = ?,
                failure_reason = ?,
                paid_at = CASE
                    WHEN ? = 'paid'
                        THEN COALESCE(paid_at, CURRENT_TIMESTAMP)
                    ELSE paid_at
                END
            WHERE payment_id = ?
            `,
            [status, failureReason, status, paymentId]
        );
    }

    public async recordWebhookEvent(
        provider: string,
        eventId: string,
        payloadSha256: string
    ): Promise<boolean> {
        try {
            await this.db.query<ResultSetHeader>(
                `
                INSERT INTO payment_webhook_events
                (
                    provider,
                    provider_event_id,
                    payload_sha256
                )
                VALUES (?, ?, ?)
                `,
                [provider, eventId, payloadSha256]
            );

            return true;
        } catch (error) {
            if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                return false;
            }

            throw error;
        }
    }

    public async markWebhookProcessed(
        provider: string,
        eventId: string,
        processingError: string | null = null
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE payment_webhook_events
            SET processed_at = CURRENT_TIMESTAMP,
                processing_error = ?
            WHERE provider = ?
              AND provider_event_id = ?
            `,
            [processingError, provider, eventId]
        );
    }

    public async createRefund(
        paymentId: number,
        amount: string,
        reason: string | null,
        status: RefundStatus
    ): Promise<number> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            INSERT INTO refunds
            (
                payment_id,
                amount,
                reason,
                status
            )
            VALUES (?, ?, ?, ?)
            `,
            [paymentId, amount, reason, status]
        );

        return result.insertId;
    }

    public async updateRefund(
        refundId: number,
        providerRefundId: string | null,
        status: RefundStatus
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE refunds
            SET provider_refund_id = ?,
                status = ?
            WHERE refund_id = ?
            `,
            [providerRefundId, status, refundId]
        );
    }

    private baseSelect(): string {
        return `
            SELECT
                payment_id,
                order_id,
                provider,
                provider_payment_id,
                provider_order_reference,
                idempotency_key,
                amount,
                currency,
                status,
                checkout_url,
                checkout_json,
                failure_reason,
                paid_at,
                created_at,
                updated_at
            FROM payments
        `;
    }

    private mapRow(row: PaymentRow): PaymentRecord {
        let checkoutJson: string | null = null;

        if (typeof row.checkout_json === "string") {
            checkoutJson = row.checkout_json;
        } else if (row.checkout_json) {
            checkoutJson = JSON.stringify(row.checkout_json);
        }

        return {
            paymentId: row.payment_id,
            orderId: row.order_id,
            provider: row.provider,
            providerPaymentId: row.provider_payment_id,
            providerOrderReference: row.provider_order_reference,
            idempotencyKey: row.idempotency_key,
            amount: row.amount,
            currency: row.currency,
            status: row.status,
            checkoutUrl: row.checkout_url,
            checkoutJson,
            failureReason: row.failure_reason,
            paidAt: row.paid_at,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }
}

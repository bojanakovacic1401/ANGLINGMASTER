import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    RefundOperation,
    RefundStatus
} from "../../Domain/enums/PaymentLifecycle";
import {
    IRefundRepository,
    RefundItemRecord,
    RefundRecord
} from "../../Domain/repositories/IRefundRepository";

type RefundRow = RowDataPacket & {
    refund_id: number;
    payment_id: number;
    order_id: number;
    provider_refund_id: string | null;
    idempotency_key: string;
    provider_request_id: string;
    operation: RefundOperation;
    execution_mode: "automatic" | "manual";
    fiscalization_required: number | boolean;
    items_amount: string;
    shipping_amount: string;
    amount: string;
    currency: string;
    reason: string | null;
    buyer_id: string | null;
    status: RefundStatus;
    failure_reason: string | null;
    manual_confirmed_by: number | null;
    manual_confirmed_at: Date | null;
    completed_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

type RefundItemRow = RowDataPacket & {
    refund_item_id: number;
    refund_id: number;
    order_item_id: number;
    sku: string;
    product_name: string;
    quantity: number;
    unit_price: string;
    fiscal_tax_label: string | null;
};

export class RefundRepository implements IRefundRepository {
    public constructor(private db: Pool) {}

    public async findById(
        refundId: number
    ): Promise<RefundRecord | null> {
        const [rows] = await this.db.query<RefundRow[]>(
            `${this.baseSelect()}
             WHERE r.refund_id = ?
             LIMIT 1`,
            [refundId]
        );

        return rows.length === 0 ? null : this.mapRefund(rows[0]);
    }

    public async findByIdempotencyKey(
        idempotencyKey: string
    ): Promise<RefundRecord | null> {
        const [rows] = await this.db.query<RefundRow[]>(
            `${this.baseSelect()}
             WHERE r.idempotency_key = ?
             LIMIT 1`,
            [idempotencyKey]
        );

        return rows.length === 0 ? null : this.mapRefund(rows[0]);
    }

    public async findByOrderId(
        orderId: number
    ): Promise<RefundRecord[]> {
        const [rows] = await this.db.query<RefundRow[]>(
            `${this.baseSelect()}
             WHERE p.order_id = ?
             ORDER BY r.refund_id DESC`,
            [orderId]
        );

        return rows.map((row) => this.mapRefund(row));
    }

    public async findItems(
        refundId: number
    ): Promise<RefundItemRecord[]> {
        const [rows] = await this.db.query<RefundItemRow[]>(
            `
            SELECT
                refund_item_id,
                refund_id,
                order_item_id,
                sku,
                product_name,
                quantity,
                unit_price,
                fiscal_tax_label
            FROM refund_items
            WHERE refund_id = ?
            ORDER BY refund_item_id ASC
            `,
            [refundId]
        );

        return rows.map((row) => ({
            refundItemId: row.refund_item_id,
            refundId: row.refund_id,
            orderItemId: row.order_item_id,
            sku: row.sku,
            productName: row.product_name,
            quantity: row.quantity,
            unitPrice: row.unit_price,
            fiscalTaxLabel: row.fiscal_tax_label
        }));
    }

    public async markSucceeded(
        refundId: number,
        providerRefundId: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE refunds
            SET provider_refund_id = ?,
                status = ?,
                failure_reason = NULL,
                completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)
            WHERE refund_id = ?
            `,
            [providerRefundId, RefundStatus.SUCCEEDED, refundId]
        );
    }

    public async markFailed(
        refundId: number,
        failureReason: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE refunds
            SET status = ?,
                failure_reason = ?,
                completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)
            WHERE refund_id = ?
            `,
            [RefundStatus.FAILED, failureReason.slice(0, 500), refundId]
        );
    }

    public async markPendingWithError(
        refundId: number,
        failureReason: string
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE refunds
            SET status = ?,
                failure_reason = ?,
                completed_at = NULL
            WHERE refund_id = ?
            `,
            [RefundStatus.PENDING, failureReason.slice(0, 500), refundId]
        );
    }

    private baseSelect(): string {
        return `
            SELECT
                r.refund_id,
                r.payment_id,
                p.order_id,
                r.provider_refund_id,
                r.idempotency_key,
                r.provider_request_id,
                r.operation,
                r.execution_mode,
                r.fiscalization_required,
                r.items_amount,
                r.shipping_amount,
                r.amount,
                r.currency,
                r.reason,
                r.buyer_id,
                r.status,
                r.failure_reason,
                r.manual_confirmed_by,
                r.manual_confirmed_at,
                r.completed_at,
                r.created_at,
                r.updated_at
            FROM refunds r
            INNER JOIN payments p
                ON p.payment_id = r.payment_id
        `;
    }

    private mapRefund(row: RefundRow): RefundRecord {
        return {
            refundId: row.refund_id,
            paymentId: row.payment_id,
            orderId: row.order_id,
            providerRefundId: row.provider_refund_id,
            idempotencyKey: row.idempotency_key,
            providerRequestId: row.provider_request_id,
            operation: row.operation,
            executionMode: row.execution_mode,
            fiscalizationRequired: Boolean(row.fiscalization_required),
            itemsAmount: row.items_amount,
            shippingAmount: row.shipping_amount,
            amount: row.amount,
            currency: row.currency,
            reason: row.reason,
            buyerId: row.buyer_id,
            status: row.status,
            failureReason: row.failure_reason,
            manualConfirmedBy: row.manual_confirmed_by,
            manualConfirmedAt: row.manual_confirmed_at,
            completedAt: row.completed_at,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }
}

import { randomUUID } from "crypto";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    FiscalJobStatus,
    FiscalReceiptStatus,
    FiscalReceiptType
} from "../Domain/enums/Fiscal";
import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../Domain/enums/OrderStatus";
import { RefundStatus } from "../Domain/enums/PaymentLifecycle";
import {
    FiscalReceiptRecord,
    IFiscalReceiptRepository
} from "../Domain/repositories/IFiscalReceiptRepository";
import { IOrderItemRepository } from "../Domain/repositories/IOrderItemRepository";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import {
    FiscalIssueInput,
    FiscalLineItem,
    FiscalPaymentMethod,
    FiscalProviderError,
    IFiscalProvider
} from "../Integrations/fiscal/IFiscalProvider";
import { HttpError } from "../Middleware/errorMiddleware";
import { env } from "../config/env";
import {
    decimalToMinor,
    minorToDecimal
} from "../utils/money";
import { EmailService } from "./EmailService";
import {
    enqueueFiscalRefundJob,
    enqueueFiscalSaleJob
} from "./FiscalJobQueue";

type FiscalSaleJobRow = RowDataPacket & {
    fiscal_job_id: number;
    order_id: number;
    job_type: "sale";
    idempotency_key: string;
    attempts: number;
    max_attempts: number;
};

type ClaimedFiscalSaleJob = FiscalSaleJobRow & {
    leaseToken: string;
};

type FiscalRefundJobRow = RowDataPacket & {
    fiscal_refund_job_id: number;
    order_id: number;
    refund_id: number;
    idempotency_key: string;
    attempts: number;
    max_attempts: number;
};

type ClaimedFiscalRefundJob = FiscalRefundJobRow & {
    leaseToken: string;
};

type RefundFiscalRow = RowDataPacket & {
    refund_id: number;
    order_id: number;
    amount: string;
    shipping_amount: string;
    currency: string;
    status: RefundStatus;
    fiscalization_required: number | boolean;
    buyer_id: string | null;
    order_number: string;
    customer_email: string;
    payment_method: PaymentMethod;
};

type RefundFiscalItemRow = RowDataPacket & {
    sku: string;
    product_name: string;
    quantity: number;
    unit_price: string;
    fiscal_tax_label: string | null;
};

type SaleFiscalReceiptRow = RowDataPacket & {
    fiscal_number: string;
    provider_issued_at: string | null;
};

export class FiscalService {
    public constructor(
        private db: Pool,
        private receipts: IFiscalReceiptRepository,
        private orders: IOrderRepository,
        private orderItems: IOrderItemRepository,
        private provider: IFiscalProvider,
        private emailService: EmailService
    ) {}

    public async getReceiptsForOrder(
        requesterUserId: number,
        orderId: number,
        isAdmin = false
    ): Promise<FiscalReceiptRecord[]> {
        this.validatePositiveId(requesterUserId, "user id");
        this.validatePositiveId(orderId, "order id");

        const order = await this.orders.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (!isAdmin && order.userId !== requesterUserId) {
            throw new HttpError(404, "Order not found.");
        }

        return this.receipts.findByOrderId(orderId);
    }

    public async retrySale(orderId: number): Promise<void> {
        this.validatePositiveId(orderId, "order id");

        const order = await this.orders.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (!this.isSaleReadyForFiscalization(order)) {
            throw new HttpError(
                409,
                "Sale is not ready for fiscalization. COD delivery has not reached the configured fiscal trigger, while other payment flows require confirmed payment."
            );
        }

        await enqueueFiscalSaleJob(this.db, orderId, { manualRetry: true });
    }

    public async retryRefund(
        orderId: number,
        refundId: number
    ): Promise<void> {
        this.validatePositiveId(orderId, "order id");
        this.validatePositiveId(refundId, "refund id");

        const [rows] = await this.db.query<RefundFiscalRow[]>(
            `
            SELECT
                r.refund_id,
                p.order_id,
                r.amount,
                r.shipping_amount,
                r.currency,
                r.status,
                r.fiscalization_required,
                r.buyer_id,
                o.order_number,
                o.customer_email,
                o.payment_method
            FROM refunds r
            INNER JOIN payments p
                ON p.payment_id = r.payment_id
            INNER JOIN orders o
                ON o.order_id = p.order_id
            WHERE r.refund_id = ?
              AND p.order_id = ?
            LIMIT 1
            `,
            [refundId, orderId]
        );

        if (rows.length === 0) {
            throw new HttpError(404, "Refund not found.");
        }

        if (rows[0].status !== RefundStatus.SUCCEEDED) {
            throw new HttpError(
                409,
                "Only a successfully completed payment refund can be fiscalized."
            );
        }

        if (!Boolean(rows[0].fiscalization_required)) {
            throw new HttpError(
                409,
                "This refund is a payment-only reconciliation and must not reverse the fiscal sale."
            );
        }

        await enqueueFiscalRefundJob(this.db, orderId, refundId, { manualRetry: true });
    }

    public async processPendingJobs(limit = 10): Promise<number> {
        if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
            throw new HttpError(400, "Invalid fiscal worker limit.");
        }

        let processed = 0;

        for (let i = 0; i < limit; i += 1) {
            const saleJob = await this.claimNextSaleJob();

            if (saleJob) {
                try {
                    await this.issueSaleForOrder(
                        saleJob.order_id,
                        saleJob.idempotency_key
                    );

                    const completed = await this.markSaleJobDone(
                        saleJob.fiscal_job_id,
                        saleJob.leaseToken
                    );

                    if (!completed) {
                        console.warn(
                            `Fiscal sale job ${saleJob.fiscal_job_id} lost its lease before completion; stale worker result was ignored.`
                        );
                    }
                } catch (error) {
                    const rescheduled = await this.rescheduleFailedSaleJob(
                        saleJob,
                        error
                    );

                    if (!rescheduled) {
                        console.warn(
                            `Fiscal sale job ${saleJob.fiscal_job_id} lost its lease after an error; stale worker failure was ignored.`
                        );
                    }
                }

                processed += 1;
                continue;
            }

            const refundJob = await this.claimNextRefundJob();

            if (!refundJob) {
                break;
            }

            try {
                await this.issueRefundForRefund(
                    refundJob.refund_id,
                    refundJob.idempotency_key
                );

                const completed = await this.markRefundJobDone(
                    refundJob.fiscal_refund_job_id,
                    refundJob.leaseToken
                );

                if (!completed) {
                    console.warn(
                        `Fiscal refund job ${refundJob.fiscal_refund_job_id} lost its lease before completion; stale worker result was ignored.`
                    );
                }
            } catch (error) {
                const rescheduled = await this.rescheduleFailedRefundJob(
                    refundJob,
                    error
                );

                if (!rescheduled) {
                    console.warn(
                        `Fiscal refund job ${refundJob.fiscal_refund_job_id} lost its lease after an error; stale worker failure was ignored.`
                    );
                }
            }

            processed += 1;
        }

        return processed;
    }

    public async issueSaleForOrder(
        orderId: number,
        idempotencyKey = `sale-order-${orderId}`
    ): Promise<FiscalReceiptRecord> {
        this.validatePositiveId(orderId, "order id");

        const order = await this.orders.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (!this.isSaleReadyForFiscalization(order)) {
            throw new HttpError(
                409,
                "Fiscal sale receipt is not allowed yet. COD delivery has not reached the configured fiscal trigger, while other payment flows require confirmed payment."
            );
        }

        const existing = await this.receipts.findByIdempotencyKey(
            idempotencyKey
        );

        if (existing?.status === FiscalReceiptStatus.ISSUED) {
            return existing;
        }

        const items = await this.orderItems.findByOrderId(orderId);

        if (items.length === 0) {
            throw new Error("Order does not contain fiscalizable items.");
        }

        const fiscalItems: FiscalLineItem[] = items.map((item) => {
            const taxLabel = item.fiscalTaxLabel?.trim();

            if (!taxLabel) {
                throw new Error(
                    `Order item ${item.id} does not have a fiscal tax label snapshot.`
                );
            }

            const totalMinor =
                decimalToMinor(item.unitPrice) * BigInt(item.quantity);

            return {
                sku: item.sku,
                name: item.productName,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                totalAmount: minorToDecimal(totalMinor),
                taxLabel
            };
        });

        if (decimalToMinor(order.shippingCost) > 0n) {
            const shippingTaxLabel = env.FISCAL_SHIPPING_TAX_LABEL;

            if (!shippingTaxLabel) {
                throw new Error(
                    "FISCAL_SHIPPING_TAX_LABEL is required when the merchant charges delivery."
                );
            }

            fiscalItems.push({
                sku: "SHIPPING",
                name: "Dostava",
                quantity: 1,
                unitPrice: order.shippingCost,
                totalAmount: order.shippingCost,
                taxLabel: shippingTaxLabel
            });
        }

        this.assertFiscalTotal(order.totalAmount, fiscalItems);

        const paymentMethod = this.mapPaymentMethod(order.paymentMethod);

        let receipt = existing;

        if (!receipt) {
            receipt = await this.receipts.createPending({
                orderId,
                refundId: null,
                provider: this.provider.name,
                type: FiscalReceiptType.SALE,
                idempotencyKey,
                amount: order.totalAmount,
                currency: order.currency
            });
        } else if (receipt.status === FiscalReceiptStatus.FAILED) {
            await this.receipts.markPendingForRetry(receipt.id);
        }

        const input: FiscalIssueInput = {
            idempotencyKey,
            orderId: order.id,
            orderNumber: order.orderNumber,
            amount: order.totalAmount,
            currency: order.currency,
            paymentMethod,
            customerEmail: order.customerEmail,
            // PURS buyer identification: code 10 denotes a domestic buyer PIB.
            buyerId: order.wholesale ? `10:${order.wholesale.company.pib}` : null,
            items: fiscalItems,
            recoveryLookupFirst: Boolean(existing)
        };

        try {
            const issued = await this.provider.issueSale(input);

            await this.receipts.markIssued(
                receipt.id,
                issued.externalId,
                issued.fiscalNumber,
                issued.receiptUrl,
                issued.providerIssuedAt
            );

            const updated = await this.receipts.findByIdempotencyKey(
                idempotencyKey
            );

            if (!updated) {
                throw new Error("Issued fiscal receipt could not be reloaded.");
            }

            try {
                await this.emailService.sendFiscalReceipt(
                    order.customerEmail,
                    order.orderNumber,
                    issued.fiscalNumber,
                    issued.receiptUrl
                );
            } catch (emailError) {
                console.error(
                    "Fiscal receipt email failed after successful fiscalization",
                    emailError
                );
            }

            return updated;
        } catch (error) {
            await this.receipts.markFailed(
                receipt.id,
                this.errorMessage(error)
            );

            throw error;
        }
    }

    public async issueRefundForRefund(
        refundId: number,
        idempotencyKey = `refund-${refundId}`
    ): Promise<FiscalReceiptRecord> {
        this.validatePositiveId(refundId, "refund id");

        const [refundRows] = await this.db.query<RefundFiscalRow[]>(
            `
            SELECT
                r.refund_id,
                p.order_id,
                r.amount,
                r.shipping_amount,
                r.currency,
                r.status,
                r.fiscalization_required,
                r.buyer_id,
                o.order_number,
                o.customer_email,
                o.payment_method
            FROM refunds r
            INNER JOIN payments p
                ON p.payment_id = r.payment_id
            INNER JOIN orders o
                ON o.order_id = p.order_id
            WHERE r.refund_id = ?
            LIMIT 1
            `,
            [refundId]
        );

        if (refundRows.length === 0) {
            throw new HttpError(404, "Refund not found.");
        }

        const refund = refundRows[0];

        if (refund.status !== RefundStatus.SUCCEEDED) {
            throw new HttpError(
                409,
                "Fiscal refund cannot be issued before the payment refund succeeds."
            );
        }

        if (!Boolean(refund.fiscalization_required)) {
            throw new HttpError(
                409,
                "This refund is payment reconciliation only and has no fiscal refund job."
            );
        }

        const buyerId = refund.buyer_id?.trim();
        if (!buyerId) {
            throw new HttpError(
                409,
                "Fiscal refund requires buyer identification."
            );
        }

        const existing = await this.receipts.findByIdempotencyKey(
            idempotencyKey
        );

        if (existing?.status === FiscalReceiptStatus.ISSUED) {
            return existing;
        }

        const [saleReceiptRows] = await this.db.query<SaleFiscalReceiptRow[]>(
            `
            SELECT fiscal_number, provider_issued_at
            FROM fiscal_receipts
            WHERE order_id = ?
              AND receipt_type = ?
              AND status = ?
              AND fiscal_number IS NOT NULL
            ORDER BY fiscal_receipt_id ASC
            LIMIT 1
            `,
            [
                refund.order_id,
                FiscalReceiptType.SALE,
                FiscalReceiptStatus.ISSUED
            ]
        );

        if (saleReceiptRows.length === 0) {
            throw new Error(
                "Original fiscal sale receipt is not issued yet. Refund fiscalization will retry later."
            );
        }

        const [itemRows] = await this.db.query<RefundFiscalItemRow[]>(
            `
            SELECT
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

        const fiscalItems: FiscalLineItem[] = itemRows.map((item) => {
            const taxLabel = item.fiscal_tax_label?.trim();

            if (!taxLabel) {
                throw new Error(
                    `Refund item ${item.sku} does not have a fiscal tax label snapshot.`
                );
            }

            const totalMinor =
                decimalToMinor(item.unit_price) * BigInt(item.quantity);

            return {
                sku: item.sku,
                name: item.product_name,
                quantity: item.quantity,
                unitPrice: item.unit_price,
                totalAmount: minorToDecimal(totalMinor),
                taxLabel
            };
        });

        if (decimalToMinor(refund.shipping_amount) > 0n) {
            const shippingTaxLabel = env.FISCAL_SHIPPING_TAX_LABEL;

            if (!shippingTaxLabel) {
                throw new Error(
                    "FISCAL_SHIPPING_TAX_LABEL is required to fiscalize a delivery refund."
                );
            }

            fiscalItems.push({
                sku: "SHIPPING",
                name: "Dostava",
                quantity: 1,
                unitPrice: refund.shipping_amount,
                totalAmount: refund.shipping_amount,
                taxLabel: shippingTaxLabel
            });
        }

        if (fiscalItems.length === 0) {
            throw new Error("Refund does not contain fiscalizable lines.");
        }

        this.assertFiscalTotal(refund.amount, fiscalItems);

        let receipt = existing;

        if (!receipt) {
            receipt = await this.receipts.createPending({
                orderId: refund.order_id,
                refundId,
                provider: this.provider.name,
                type: FiscalReceiptType.REFUND,
                idempotencyKey,
                amount: refund.amount,
                currency: refund.currency
            });
        } else if (receipt.status === FiscalReceiptStatus.FAILED) {
            await this.receipts.markPendingForRetry(receipt.id);
        }

        const input: FiscalIssueInput = {
            idempotencyKey,
            orderId: refund.order_id,
            orderNumber: refund.order_number,
            amount: refund.amount,
            currency: refund.currency,
            // COD refunds in this online-store workflow are returned by bank
            // transfer. This also avoids the in-person cash Copy-Refund receipt
            // flow, which requires a handwritten customer signature.
            paymentMethod: refund.payment_method === PaymentMethod.CASH
                ? "transfer"
                : this.mapPaymentMethod(refund.payment_method),
            customerEmail: refund.customer_email,
            items: fiscalItems,
            buyerId,
            referencedFiscalNumber: saleReceiptRows[0].fiscal_number,
            referencedFiscalIssuedAt: saleReceiptRows[0].provider_issued_at,
            recoveryLookupFirst: Boolean(existing)
        };

        try {
            const issued = await this.provider.issueRefund(input);

            await this.receipts.markIssued(
                receipt.id,
                issued.externalId,
                issued.fiscalNumber,
                issued.receiptUrl,
                issued.providerIssuedAt
            );

            const updated = await this.receipts.findByIdempotencyKey(
                idempotencyKey
            );

            if (!updated) {
                throw new Error("Issued fiscal refund could not be reloaded.");
            }

            try {
                await this.emailService.sendFiscalReceipt(
                    refund.customer_email,
                    refund.order_number,
                    issued.fiscalNumber,
                    issued.receiptUrl
                );
            } catch (emailError) {
                console.error(
                    "Fiscal refund email failed after successful fiscalization",
                    emailError
                );
            }

            return updated;
        } catch (error) {
            await this.receipts.markFailed(
                receipt.id,
                this.errorMessage(error)
            );

            throw error;
        }
    }

    private async claimNextSaleJob(): Promise<ClaimedFiscalSaleJob | null> {
        const connection = await this.db.getConnection();
        const leaseToken = randomUUID();

        try {
            await connection.beginTransaction();

            const [rows] = await connection.query<FiscalSaleJobRow[]>(
                `
                SELECT
                    fiscal_job_id,
                    order_id,
                    job_type,
                    idempotency_key,
                    attempts,
                    max_attempts
                FROM fiscal_jobs
                WHERE
                    (
                        status = ?
                        OR (
                            status = ?
                            AND (
                                locked_at IS NULL
                                OR locked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE)
                            )
                        )
                    )
                    AND next_attempt_at <= CURRENT_TIMESTAMP
                    AND attempts < max_attempts
                ORDER BY fiscal_job_id ASC
                LIMIT 1
                FOR UPDATE SKIP LOCKED
                `,
                [FiscalJobStatus.PENDING, FiscalJobStatus.PROCESSING]
            );

            if (rows.length === 0) {
                await connection.commit();
                return null;
            }

            const job = rows[0];

            const [claimed] = await connection.query<ResultSetHeader>(
                `
                UPDATE fiscal_jobs
                SET status = ?,
                    locked_at = CURRENT_TIMESTAMP,
                    locked_by = ?
                WHERE fiscal_job_id = ?
                `,
                [FiscalJobStatus.PROCESSING, leaseToken, job.fiscal_job_id]
            );

            if (claimed.affectedRows !== 1) {
                throw new Error("Fiscal sale job lease could not be acquired.");
            }

            await connection.commit();
            return {
                ...job,
                leaseToken
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    private async claimNextRefundJob(): Promise<ClaimedFiscalRefundJob | null> {
        const connection = await this.db.getConnection();
        const leaseToken = randomUUID();

        try {
            await connection.beginTransaction();

            const [rows] = await connection.query<FiscalRefundJobRow[]>(
                `
                SELECT
                    fiscal_refund_job_id,
                    order_id,
                    refund_id,
                    idempotency_key,
                    attempts,
                    max_attempts
                FROM fiscal_refund_jobs
                WHERE
                    (
                        status = ?
                        OR (
                            status = ?
                            AND (
                                locked_at IS NULL
                                OR locked_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE)
                            )
                        )
                    )
                    AND next_attempt_at <= CURRENT_TIMESTAMP
                    AND attempts < max_attempts
                ORDER BY fiscal_refund_job_id ASC
                LIMIT 1
                FOR UPDATE SKIP LOCKED
                `,
                [FiscalJobStatus.PENDING, FiscalJobStatus.PROCESSING]
            );

            if (rows.length === 0) {
                await connection.commit();
                return null;
            }

            const job = rows[0];

            const [claimed] = await connection.query<ResultSetHeader>(
                `
                UPDATE fiscal_refund_jobs
                SET status = ?,
                    locked_at = CURRENT_TIMESTAMP,
                    locked_by = ?
                WHERE fiscal_refund_job_id = ?
                `,
                [
                    FiscalJobStatus.PROCESSING,
                    leaseToken,
                    job.fiscal_refund_job_id
                ]
            );

            if (claimed.affectedRows !== 1) {
                throw new Error("Fiscal refund job lease could not be acquired.");
            }

            await connection.commit();
            return {
                ...job,
                leaseToken
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    private async markSaleJobDone(
        jobId: number,
        leaseToken: string
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE fiscal_jobs
            SET status = ?,
                locked_at = NULL,
                locked_by = NULL,
                last_error = NULL,
                completed_at = CURRENT_TIMESTAMP
            WHERE fiscal_job_id = ?
              AND status = ?
              AND locked_by = ?
            `,
            [
                FiscalJobStatus.DONE,
                jobId,
                FiscalJobStatus.PROCESSING,
                leaseToken
            ]
        );

        return result.affectedRows === 1;
    }

    private async markRefundJobDone(
        jobId: number,
        leaseToken: string
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE fiscal_refund_jobs
            SET status = ?,
                locked_at = NULL,
                locked_by = NULL,
                last_error = NULL,
                completed_at = CURRENT_TIMESTAMP
            WHERE fiscal_refund_job_id = ?
              AND status = ?
              AND locked_by = ?
            `,
            [
                FiscalJobStatus.DONE,
                jobId,
                FiscalJobStatus.PROCESSING,
                leaseToken
            ]
        );

        return result.affectedRows === 1;
    }

    private async rescheduleFailedSaleJob(
        job: ClaimedFiscalSaleJob,
        error: unknown
    ): Promise<boolean> {
        const nextAttempt = job.attempts + 1;
        const terminal =
            nextAttempt >= job.max_attempts ||
            (error instanceof FiscalProviderError && !error.retryable);
        const delayMinutes = Math.min(60, 2 ** Math.min(nextAttempt, 6));

        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE fiscal_jobs
            SET status = ?,
                attempts = ?,
                next_attempt_at = DATE_ADD(
                    CURRENT_TIMESTAMP,
                    INTERVAL ? MINUTE
                ),
                locked_at = NULL,
                locked_by = NULL,
                last_error = ?
            WHERE fiscal_job_id = ?
              AND status = ?
              AND locked_by = ?
            `,
            [
                terminal ? FiscalJobStatus.FAILED : FiscalJobStatus.PENDING,
                nextAttempt,
                delayMinutes,
                this.errorMessage(error).slice(0, 500),
                job.fiscal_job_id,
                FiscalJobStatus.PROCESSING,
                job.leaseToken
            ]
        );

        if (result.affectedRows === 1) {
            console.error(
                `Fiscal sale job ${job.fiscal_job_id} failed`,
                error
            );
            return true;
        }

        return false;
    }

    private async rescheduleFailedRefundJob(
        job: ClaimedFiscalRefundJob,
        error: unknown
    ): Promise<boolean> {
        const nextAttempt = job.attempts + 1;
        const terminal =
            nextAttempt >= job.max_attempts ||
            (error instanceof FiscalProviderError && !error.retryable);
        const delayMinutes = Math.min(60, 2 ** Math.min(nextAttempt, 6));

        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE fiscal_refund_jobs
            SET status = ?,
                attempts = ?,
                next_attempt_at = DATE_ADD(
                    CURRENT_TIMESTAMP,
                    INTERVAL ? MINUTE
                ),
                locked_at = NULL,
                locked_by = NULL,
                last_error = ?
            WHERE fiscal_refund_job_id = ?
              AND status = ?
              AND locked_by = ?
            `,
            [
                terminal ? FiscalJobStatus.FAILED : FiscalJobStatus.PENDING,
                nextAttempt,
                delayMinutes,
                this.errorMessage(error).slice(0, 500),
                job.fiscal_refund_job_id,
                FiscalJobStatus.PROCESSING,
                job.leaseToken
            ]
        );

        if (result.affectedRows === 1) {
            console.error(
                `Fiscal refund job ${job.fiscal_refund_job_id} failed`,
                error
            );
            return true;
        }

        return false;
    }

    private assertFiscalTotal(
        orderTotal: string,
        items: FiscalLineItem[]
    ): void {
        const calculated = items.reduce(
            (sum, item) => sum + decimalToMinor(item.totalAmount),
            0n
        );

        if (calculated !== decimalToMinor(orderTotal)) {
            throw new Error(
                "Fiscal line-item total does not match the expected total."
            );
        }
    }

    private isSaleReadyForFiscalization(order: {
        paymentStatus: PaymentStatus;
        paymentMethod: PaymentMethod;
        shippingMethod: ShippingMethod;
        status: OrderStatus;
    }): boolean {
        // Delivery COD follows an explicit fiscal trigger. Do not let an
        // accidentally early payment flag bypass the configured boundary.
        if (
            order.paymentMethod === PaymentMethod.CASH &&
            order.shippingMethod === ShippingMethod.DELIVERY
        ) {
            if (env.FISCAL_COD_SALE_TRIGGER === "dispatch") {
                return (
                    order.status === OrderStatus.SHIPPED ||
                    order.status === OrderStatus.DELIVERED
                );
            }

            return order.status === OrderStatus.DELIVERED;
        }

        return (
            order.paymentStatus === PaymentStatus.PAID ||
            order.paymentStatus === PaymentStatus.PARTIALLY_REFUNDED ||
            order.paymentStatus === PaymentStatus.REFUNDED
        );
    }

    private mapPaymentMethod(method: PaymentMethod): FiscalPaymentMethod {
        if (method === PaymentMethod.CARD) {
            return "card";
        }

        if (method === PaymentMethod.CASH) {
            return "cash";
        }

        throw new Error("Unsupported fiscal payment method.");
    }

    private errorMessage(error: unknown): string {
        return error instanceof Error
            ? error.message
            : "Unknown fiscalization error.";
    }

    private validatePositiveId(value: number, label: string): void {
        if (!Number.isInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${label}.`);
        }
    }
}

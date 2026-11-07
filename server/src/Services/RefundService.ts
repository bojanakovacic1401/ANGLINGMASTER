import { runTransaction } from "../Database/transaction";
import { randomUUID } from "crypto";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    PaymentMethod,
    PaymentStatus
} from "../Domain/enums/OrderStatus";
import {
    RefundOperation,
    RefundStatus
} from "../Domain/enums/PaymentLifecycle";
import { IAuditRepository } from "../Domain/repositories/IAuditRepository";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import { IPaymentRepository } from "../Domain/repositories/IPaymentRepository";
import {
    IRefundRepository,
    RefundItemRecord,
    RefundRecord
} from "../Domain/repositories/IRefundRepository";
import {
    IPaymentGateway,
    PaymentGatewayOperationError
} from "../Integrations/payment/IPaymentGateway";
import { HttpError } from "../Middleware/errorMiddleware";
import {
    decimalToMinor,
    minorToDecimal
} from "../utils/money";
import { EmailService } from "./EmailService";
import { enqueueFiscalRefundJob } from "./FiscalJobQueue";

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{16,100}$/;

export type RefundRequestItem = {
    orderItemId: number;
    quantity: number;
};

export type CreateRefundInput = {
    items: RefundRequestItem[];
    refundShipping?: boolean;
    reason?: string | null;
    buyerId?: string | null;
    operation?: RefundOperation;
    /** Internal-only: false for payment reconciliation refunds that must not alter the fiscal sale. */
    fiscalizationRequired?: boolean;
};

export type RefundView = RefundRecord & {
    items: RefundItemRecord[];
};

type PaymentContextRow = RowDataPacket & {
    payment_id: number;
    provider: string;
    provider_payment_id: string | null;
    payment_amount: string;
    payment_currency: string;
    payment_status: PaymentStatus;
    order_id: number;
    order_number: string;
    order_payment_method: PaymentMethod;
    order_shipping_cost: string;
};

type OrderItemRow = RowDataPacket & {
    order_item_id: number;
    sku: string;
    product_name: string;
    quantity: number;
    unit_price: string;
    fiscal_tax_label: string | null;
};

type RefundedQuantityRow = RowDataPacket & {
    order_item_id: number;
    reserved_quantity: string;
};

type SumAmountRow = RowDataPacket & {
    total_amount: string | null;
};

type RefundLockRow = RowDataPacket & {
    refund_id: number;
    status: RefundStatus;
    payment_id: number;
    fiscalization_required: number | boolean;
};

export class RefundService {
    public constructor(
        private db: Pool,
        private refunds: IRefundRepository,
        private payments: IPaymentRepository,
        private orders: IOrderRepository,
        private gateway: IPaymentGateway,
        private emailService: EmailService,
        private audit: IAuditRepository
    ) {}

    public async createRefund(
        adminUserId: number,
        orderId: number,
        idempotencyKey: string,
        input: CreateRefundInput
    ): Promise<RefundView> {
        this.validatePositiveId(adminUserId, "admin user id");
        this.validatePositiveId(orderId, "order id");
        this.validateIdempotencyKey(idempotencyKey);

        const existing = await this.refunds.findByIdempotencyKey(
            idempotencyKey
        );

        if (existing) {
            if (existing.orderId !== orderId) {
                throw new HttpError(
                    409,
                    "Idempotency key is already used for another order."
                );
            }

            return this.toView(existing);
        }

        const normalizedItems = this.normalizeItems(input.items ?? []);
        const refundShipping = input.refundShipping === true;
        const reason = this.normalizeReason(input.reason ?? null);
        const operation = input.operation ?? RefundOperation.RETURN;
        const fiscalizationRequired = input.fiscalizationRequired !== false;
        const buyerId = fiscalizationRequired
            ? this.normalizeBuyerId(input.buyerId ?? null)
            : null;

        if (
            operation !== RefundOperation.RETURN &&
            operation !== RefundOperation.VOID
        ) {
            throw new HttpError(400, "Invalid refund operation.");
        }

        if (normalizedItems.length === 0 && !refundShipping) {
            throw new HttpError(
                400,
                "Refund must contain at least one order item or delivery charge."
            );
        }

        let refundId!: number;
        let providerPaymentId: string | null = null;
        let providerName!: string;
        let orderPaymentMethod!: PaymentMethod;
        let executionMode!: "automatic" | "manual";
        let amount!: string;
        let currency!: string;
        let providerRequestId!: string;

        try {
            await runTransaction(this.db, async connection => {
                await connection.query("SELECT order_id FROM orders WHERE order_id = ? FOR UPDATE", [orderId]);

                const [paymentRows] = await connection.query<PaymentContextRow[]>(
                    `
                    SELECT
                        p.payment_id,
                        p.provider,
                        p.provider_payment_id,
                        p.amount AS payment_amount,
                        p.currency AS payment_currency,
                        p.status AS payment_status,
                        o.order_id,
                        o.order_number,
                        o.payment_method AS order_payment_method,
                        o.shipping_cost AS order_shipping_cost
                    FROM orders o
                    INNER JOIN payments p
                        ON p.order_id = o.order_id
                    WHERE o.order_id = ?
                      AND p.status IN (?, ?, ?)
                    ORDER BY p.payment_id DESC
                    LIMIT 1
                    FOR UPDATE
                    `,
                    [
                        orderId,
                        PaymentStatus.PAID,
                        PaymentStatus.PARTIALLY_REFUNDED,
                        PaymentStatus.REFUNDED
                    ]
                );

                if (paymentRows.length === 0) {
                    throw new HttpError(
                        409,
                        "Order does not have a refundable successful payment."
                    );
                }

                const payment = paymentRows[0];
                orderPaymentMethod = payment.order_payment_method;

                if (payment.order_payment_method === PaymentMethod.CARD) {
                    executionMode = this.gateway.refundExecutionMode;

                    if (payment.provider !== this.gateway.name) {
                        throw new HttpError(
                            409,
                            "The active payment gateway does not match the original payment provider."
                        );
                    }

                    if (!payment.provider_payment_id) {
                        throw new HttpError(
                            409,
                            "Payment provider transaction id is missing."
                        );
                    }
                } else if (payment.order_payment_method === PaymentMethod.CASH) {
                    executionMode = "manual";

                    if (payment.provider !== "cash") {
                        throw new HttpError(
                            409,
                            "Cash payment ledger entry is missing or invalid."
                        );
                    }

                    if (operation === RefundOperation.VOID) {
                        throw new HttpError(
                            409,
                            "Cash-on-delivery refunds use the return operation, not payment void."
                        );
                    }
                } else {
                    throw new HttpError(409, "Unsupported payment method for refund.");
                }

                if (payment.payment_status === PaymentStatus.REFUNDED) {
                    throw new HttpError(409, "Payment is already fully refunded.");
                }

                const orderItemIds = normalizedItems.map(
                    (item) => item.orderItemId
                );

                const itemRows = await this.loadOrderItemsForUpdate(
                    connection,
                    orderId,
                    orderItemIds
                );

                if (itemRows.length !== orderItemIds.length) {
                    throw new HttpError(
                        400,
                        "One or more refund items do not belong to this order."
                    );
                }

                const reservedQuantities = await this.loadReservedQuantities(
                    connection,
                    payment.payment_id,
                    orderItemIds
                );

                let itemsMinor = 0n;
                const itemMap = new Map(
                    itemRows.map((row) => [row.order_item_id, row])
                );

                for (const requested of normalizedItems) {
                    const item = itemMap.get(requested.orderItemId);

                    if (!item) {
                        throw new HttpError(400, "Invalid refund item.");
                    }

                    const alreadyReserved =
                        reservedQuantities.get(requested.orderItemId) ?? 0;

                    if (
                        requested.quantity >
                        item.quantity - alreadyReserved
                    ) {
                        throw new HttpError(
                            409,
                            `Refund quantity exceeds the refundable quantity for order item ${requested.orderItemId}.`
                        );
                    }

                    itemsMinor +=
                        decimalToMinor(item.unit_price) *
                        BigInt(requested.quantity);
                }

                const shippingMinor = refundShipping
                    ? decimalToMinor(payment.order_shipping_cost)
                    : 0n;

                if (refundShipping && shippingMinor === 0n) {
                    throw new HttpError(
                        409,
                        "This order does not have a refundable delivery charge."
                    );
                }

                if (refundShipping) {
                    const [shippingRows] = await connection.query<SumAmountRow[]>(
                        `
                        SELECT COALESCE(SUM(r.shipping_amount), 0) AS total_amount
                        FROM refunds r
                        WHERE r.payment_id = ?
                          AND r.status IN (?, ?)
                        `,
                        [
                            payment.payment_id,
                            RefundStatus.PENDING,
                            RefundStatus.SUCCEEDED
                        ]
                    );

                    const alreadyReservedShipping = decimalToMinor(
                        shippingRows[0]?.total_amount ?? "0.00"
                    );

                    if (alreadyReservedShipping > 0n) {
                        throw new HttpError(
                            409,
                            "Delivery charge has already been included in another refund."
                        );
                    }
                }

                const refundMinor = itemsMinor + shippingMinor;

                if (refundMinor <= 0n) {
                    throw new HttpError(400, "Refund amount must be positive.");
                }

                const [reservedRows] = await connection.query<SumAmountRow[]>(
                    `
                    SELECT COALESCE(SUM(amount), 0) AS total_amount
                    FROM refunds
                    WHERE payment_id = ?
                      AND status IN (?, ?)
                    `,
                    [
                        payment.payment_id,
                        RefundStatus.PENDING,
                        RefundStatus.SUCCEEDED
                    ]
                );

                const paymentMinor = decimalToMinor(payment.payment_amount);
                const alreadyReservedMinor = decimalToMinor(
                    reservedRows[0]?.total_amount ?? "0.00"
                );
                const remainingMinor = paymentMinor - alreadyReservedMinor;

                if (refundMinor > remainingMinor) {
                    throw new HttpError(
                        409,
                        "Refund amount exceeds the remaining refundable payment amount."
                    );
                }

                if (
                    operation === RefundOperation.VOID &&
                    (alreadyReservedMinor !== 0n || refundMinor !== paymentMinor)
                ) {
                    throw new HttpError(
                        409,
                        "A void must reverse the complete original payment and cannot follow another refund."
                    );
                }

                providerRequestId = randomUUID();
                amount = minorToDecimal(refundMinor);
                currency = payment.payment_currency;
                providerPaymentId = payment.provider_payment_id;
                providerName = payment.provider;

                const [result] = await connection.query<ResultSetHeader>(
                        `
                        INSERT INTO refunds
                        (
                            payment_id,
                            idempotency_key,
                            provider_request_id,
                            operation,
                            execution_mode,
                            fiscalization_required,
                            items_amount,
                            shipping_amount,
                            amount,
                            currency,
                            reason,
                            buyer_id,
                            status,
                            failure_reason
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        `,
                        [
                            payment.payment_id,
                            idempotencyKey,
                            providerRequestId,
                            operation,
                            executionMode,
                            fiscalizationRequired,
                            minorToDecimal(itemsMinor),
                            minorToDecimal(shippingMinor),
                            amount,
                            currency,
                            reason,
                            buyerId,
                            RefundStatus.PENDING,
                            executionMode === "manual"
                                ? payment.order_payment_method === PaymentMethod.CASH
                                    ? "Return the money to the customer by bank transfer, then confirm the manual COD refund."
                                    : "Manual provider action is required before confirmation."
                                : null
                        ]
                    );
                refundId = result.insertId;

                for (const requested of normalizedItems) {
                    const item = itemMap.get(requested.orderItemId)!;

                    await connection.query<ResultSetHeader>(
                        `
                        INSERT INTO refund_items
                        (
                            refund_id,
                            order_item_id,
                            sku,
                            product_name,
                            quantity,
                            unit_price,
                            fiscal_tax_label
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        `,
                        [
                            refundId,
                            item.order_item_id,
                            item.sku,
                            item.product_name,
                            requested.quantity,
                            item.unit_price,
                            item.fiscal_tax_label
                        ]
                    );
                }

            });
        } catch (error) {
            if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                const raced = await this.refunds.findByIdempotencyKey(idempotencyKey);
                if (raced && raced.orderId === orderId) return this.toView(raced);
            }
            throw error;
        }

        if (executionMode === "manual") {
            const pending = await this.refunds.findById(refundId);

            if (!pending) {
                throw new Error("Pending manual refund could not be reloaded.");
            }

            await this.audit.create({
                actorUserId: adminUserId,
                action: "refund.manual_action_required",
                entityType: "refund",
                entityId: String(refundId),
                metadata: {
                    orderId,
                    provider: providerName,
                    paymentMethod: orderPaymentMethod,
                    amount,
                    currency,
                    operation
                }
            });

            return this.toView(pending);
        }

        if (!providerPaymentId) {
            throw new HttpError(409, "Payment provider transaction id is missing.");
        }

        try {
            const providerResult = await this.gateway.refund({
                providerPaymentId,
                amount,
                currency,
                reason,
                providerRequestId,
                operation
            });

            await this.finalizeSuccessfulRefund(
                refundId,
                providerResult.providerRefundId
            );

            const completed = await this.refunds.findById(refundId);

            if (!completed) {
                throw new Error("Completed refund could not be reloaded.");
            }

            await this.afterRefundSuccess(adminUserId, completed);
            return this.toView(completed);
        } catch (error) {
            if (
                error instanceof PaymentGatewayOperationError &&
                error.retryable
            ) {
                await this.refunds.markPendingWithError(
                    refundId,
                    "Payment provider result is unknown. Retry/reconcile this refund using the same refund record."
                );

                await this.audit.create({
                    actorUserId: adminUserId,
                    action: "refund.provider_result_unknown",
                    entityType: "refund",
                    entityId: String(refundId),
                    metadata: {
                        orderId,
                        provider: providerName,
                        amount,
                        currency
                    }
                });

                throw new HttpError(
                    502,
                    "Refund provider result is not confirmed. The refund remains pending and must be retried/reconciled."
                );
            }

            const failureMessage =
                error instanceof PaymentGatewayOperationError
                    ? error.message
                    : "Refund provider request failed.";

            await this.refunds.markFailed(refundId, failureMessage);

            await this.audit.create({
                actorUserId: adminUserId,
                action: "refund.failed",
                entityType: "refund",
                entityId: String(refundId),
                metadata: {
                    orderId,
                    provider: providerName,
                    amount,
                    currency
                }
            });

            if (error instanceof HttpError) {
                throw error;
            }

            throw new HttpError(502, "Refund request was not approved.");
        }
    }

    public async retryPendingRefund(
        adminUserId: number,
        refundId: number
    ): Promise<RefundView> {
        this.validatePositiveId(adminUserId, "admin user id");
        this.validatePositiveId(refundId, "refund id");

        const refund = await this.refunds.findById(refundId);

        if (!refund) {
            throw new HttpError(404, "Refund not found.");
        }

        if (refund.status === RefundStatus.SUCCEEDED) {
            return this.toView(refund);
        }

        if (refund.status === RefundStatus.FAILED) {
            throw new HttpError(
                409,
                "Failed refund is terminal. Create a new refund request after resolving the cause."
            );
        }

        if (refund.executionMode === "manual") {
            throw new HttpError(
                409,
                "This refund uses manual execution and must be completed before it is confirmed."
            );
        }

        const payment = await this.payments.findById(refund.paymentId);

        if (!payment || !payment.providerPaymentId) {
            throw new HttpError(
                409,
                "Original provider payment could not be resolved."
            );
        }

        if (payment.provider !== this.gateway.name) {
            throw new HttpError(
                409,
                "The active payment gateway does not match the original payment provider."
            );
        }

        try {
            const providerResult = await this.gateway.refund({
                providerPaymentId: payment.providerPaymentId,
                amount: refund.amount,
                currency: refund.currency,
                reason: refund.reason,
                providerRequestId: refund.providerRequestId,
                operation: refund.operation
            });

            await this.finalizeSuccessfulRefund(
                refund.refundId,
                providerResult.providerRefundId
            );

            const completed = await this.refunds.findById(refund.refundId);

            if (!completed) {
                throw new Error("Completed refund could not be reloaded.");
            }

            await this.afterRefundSuccess(adminUserId, completed);
            return this.toView(completed);
        } catch (error) {
            if (
                error instanceof PaymentGatewayOperationError &&
                error.retryable
            ) {
                await this.refunds.markPendingWithError(
                    refund.refundId,
                    "Payment provider result is still unknown. Reconcile or retry with the same refund record."
                );

                throw new HttpError(
                    502,
                    "Refund provider result is still not confirmed."
                );
            }

            await this.refunds.markFailed(
                refund.refundId,
                error instanceof Error
                    ? error.message
                    : "Refund provider request failed."
            );

            throw new HttpError(502, "Refund request was not approved.");
        }
    }

    public async confirmManualRefund(
        adminUserId: number,
        refundId: number,
        providerRefundId: string
    ): Promise<RefundView> {
        this.validatePositiveId(adminUserId, "admin user id");
        this.validatePositiveId(refundId, "refund id");

        const refund = await this.refunds.findById(refundId);

        if (!refund) {
            throw new HttpError(404, "Refund not found.");
        }

        const payment = await this.payments.findById(refund.paymentId);
        if (!payment) {
            throw new HttpError(409, "Original payment could not be resolved.");
        }

        const suppliedReference = String(providerRefundId ?? "").trim();
        const normalizedProviderRefundId = payment.provider === "cash"
            ? suppliedReference || `manual-cod-refund-${refundId}`
            : suppliedReference;

        if (
            !normalizedProviderRefundId ||
            normalizedProviderRefundId.length > 180
        ) {
            throw new HttpError(400, "Invalid refund confirmation reference.");
        }

        if (refund.executionMode !== "manual") {
            throw new HttpError(
                409,
                "This refund is configured for automatic provider execution."
            );
        }

        if (refund.status === RefundStatus.SUCCEEDED) {
            return this.toView(refund);
        }

        if (refund.status === RefundStatus.FAILED) {
            throw new HttpError(409, "Failed refund cannot be manually confirmed.");
        }

        await this.finalizeSuccessfulRefund(
            refundId,
            normalizedProviderRefundId,
            adminUserId
        );

        const completed = await this.refunds.findById(refundId);

        if (!completed) {
            throw new Error("Manually confirmed refund could not be reloaded.");
        }

        await this.afterRefundSuccess(adminUserId, completed);

        await this.audit.create({
            actorUserId: adminUserId,
            action: "refund.manual_provider_confirmation",
            entityType: "refund",
            entityId: String(refundId),
            metadata: {
                orderId: completed.orderId,
                provider: payment.provider,
                providerRefundId: normalizedProviderRefundId
            }
        });

        return this.toView(completed);
    }

    public async getRefundsForOrder(
        requesterUserId: number,
        orderId: number,
        isAdmin = false
    ): Promise<RefundView[]> {
        this.validatePositiveId(requesterUserId, "user id");
        this.validatePositiveId(orderId, "order id");

        const order = await this.orders.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (!isAdmin && order.userId !== requesterUserId) {
            throw new HttpError(404, "Order not found.");
        }

        const refunds = await this.refunds.findByOrderId(orderId);

        return Promise.all(
            refunds.map((refund) => this.toView(refund))
        );
    }

    private async finalizeSuccessfulRefund(
        refundId: number,
        providerRefundId: string,
        manualConfirmedBy: number | null = null
    ): Promise<void> {
        const [targets] = await this.db.query<RowDataPacket[]>(
            "SELECT p.payment_id, p.order_id FROM refunds r JOIN payments p ON p.payment_id = r.payment_id WHERE r.refund_id = ?", [refundId]);
        if (!targets.length) throw new Error("Refund not found during finalization.");
        await runTransaction(this.db, async connection => {
            await connection.query("SELECT order_id FROM orders WHERE order_id = ? FOR UPDATE", [targets[0].order_id]);
            const [paymentRows] = await connection.query<(RowDataPacket & { payment_id: number; order_id: number; amount: string })[]>(
                "SELECT payment_id, order_id, amount FROM payments WHERE payment_id = ? FOR UPDATE", [targets[0].payment_id]);
            if (!paymentRows.length) throw new Error("Payment not found during refund finalization.");
            const payment = paymentRows[0];

            const [refundRows] = await connection.query<RefundLockRow[]>(
                `
                SELECT refund_id, status, payment_id, fiscalization_required
                FROM refunds
                WHERE refund_id = ?
                LIMIT 1
                FOR UPDATE
                `,
                [refundId]
            );

            if (refundRows.length === 0) {
                throw new Error("Refund not found during finalization.");
            }

            const lockedRefund = refundRows[0];

            if (lockedRefund.status === RefundStatus.SUCCEEDED) {
                return;
            }

            await connection.query<ResultSetHeader>(
                `
                UPDATE refunds
                SET provider_refund_id = ?,
                    status = ?,
                    failure_reason = NULL,
                    manual_confirmed_by = COALESCE(?, manual_confirmed_by),
                    manual_confirmed_at = CASE
                        WHEN ? IS NULL THEN manual_confirmed_at
                        ELSE COALESCE(manual_confirmed_at, CURRENT_TIMESTAMP)
                    END,
                    completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)
                WHERE refund_id = ?
                `,
                [
                    providerRefundId,
                    RefundStatus.SUCCEEDED,
                    manualConfirmedBy,
                    manualConfirmedBy,
                    refundId
                ]
            );

            const [sumRows] = await connection.query<SumAmountRow[]>(
                `
                SELECT COALESCE(SUM(amount), 0) AS total_amount
                FROM refunds
                WHERE payment_id = ?
                  AND status = ?
                `,
                [payment.payment_id, RefundStatus.SUCCEEDED]
            );

            const refundedMinor = decimalToMinor(
                sumRows[0]?.total_amount ?? "0.00"
            );
            const paymentMinor = decimalToMinor(payment.amount);

            if (refundedMinor > paymentMinor) {
                throw new Error(
                    "Successful refunds exceed the original payment amount."
                );
            }

            const nextPaymentStatus =
                refundedMinor === paymentMinor
                    ? PaymentStatus.REFUNDED
                    : PaymentStatus.PARTIALLY_REFUNDED;

            await connection.query<ResultSetHeader>(
                `
                UPDATE payments
                SET status = ?
                WHERE payment_id = ?
                `,
                [nextPaymentStatus, payment.payment_id]
            );

            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET payment_status = ?
                WHERE order_id = ?
                `,
                [nextPaymentStatus, payment.order_id]
            );

            if (Boolean(lockedRefund.fiscalization_required)) {
                await enqueueFiscalRefundJob(
                    connection,
                    payment.order_id,
                    refundId
                );
            }

            if (nextPaymentStatus === PaymentStatus.REFUNDED) {
                await connection.query<ResultSetHeader>(
                    `UPDATE payment_reconciliation_jobs
                     SET refund_id = COALESCE(refund_id, ?),
                         status = 'resolved',
                         last_error = NULL,
                         resolved_at = COALESCE(resolved_at, CURRENT_TIMESTAMP)
                     WHERE payment_id = ?
                       AND status <> 'resolved'`,
                    [refundId, payment.payment_id]
                );
            }

        });
    }

    private async afterRefundSuccess(
        adminUserId: number,
        refund: RefundRecord
    ): Promise<void> {
        const order = await this.orders.findById(refund.orderId);

        if (order) {
            try {
                await this.emailService.sendRefundSucceeded(
                    order,
                    refund.amount,
                    refund.refundId
                );
            } catch (error) {
                console.error(
                    "Failed to queue refund confirmation email",
                    refund.refundId,
                    error
                );
            }
        }

        await this.audit.create({
            actorUserId: adminUserId,
            action: "refund.succeeded",
            entityType: "refund",
            entityId: String(refund.refundId),
            metadata: {
                orderId: refund.orderId,
                paymentId: refund.paymentId,
                amount: refund.amount,
                currency: refund.currency,
                operation: refund.operation
            }
        });
    }

    private async loadOrderItemsForUpdate(
        connection: Awaited<ReturnType<Pool["getConnection"]>>,
        orderId: number,
        orderItemIds: number[]
    ): Promise<OrderItemRow[]> {
        if (orderItemIds.length === 0) {
            return [];
        }

        const placeholders = orderItemIds.map(() => "?").join(",");

        const [rows] = await connection.query<OrderItemRow[]>(
            `
            SELECT
                order_item_id,
                sku,
                product_name,
                quantity,
                unit_price,
                fiscal_tax_label
            FROM order_items
            WHERE order_id = ?
              AND order_item_id IN (${placeholders})
            FOR UPDATE
            `,
            [orderId, ...orderItemIds]
        );

        return rows;
    }

    private async loadReservedQuantities(
        connection: Awaited<ReturnType<Pool["getConnection"]>>,
        paymentId: number,
        orderItemIds: number[]
    ): Promise<Map<number, number>> {
        const result = new Map<number, number>();

        if (orderItemIds.length === 0) {
            return result;
        }

        const placeholders = orderItemIds.map(() => "?").join(",");

        const [rows] = await connection.query<RefundedQuantityRow[]>(
            `
            SELECT
                ri.order_item_id,
                COALESCE(SUM(ri.quantity), 0) AS reserved_quantity
            FROM refund_items ri
            INNER JOIN refunds r
                ON r.refund_id = ri.refund_id
            WHERE r.payment_id = ?
              AND r.status IN (?, ?)
              AND ri.order_item_id IN (${placeholders})
            GROUP BY ri.order_item_id
            `,
            [
                paymentId,
                RefundStatus.PENDING,
                RefundStatus.SUCCEEDED,
                ...orderItemIds
            ]
        );

        for (const row of rows) {
            result.set(
                row.order_item_id,
                Number(row.reserved_quantity)
            );
        }

        return result;
    }

    private normalizeItems(items: RefundRequestItem[]): RefundRequestItem[] {
        if (!Array.isArray(items) || items.length > 100) {
            throw new HttpError(400, "Invalid refund items.");
        }

        const quantities = new Map<number, number>();

        for (const item of items) {
            if (
                !Number.isInteger(item?.orderItemId) ||
                item.orderItemId <= 0 ||
                !Number.isInteger(item?.quantity) ||
                item.quantity <= 0
            ) {
                throw new HttpError(400, "Invalid refund item.");
            }

            quantities.set(
                item.orderItemId,
                (quantities.get(item.orderItemId) ?? 0) + item.quantity
            );
        }

        return Array.from(quantities.entries()).map(
            ([orderItemId, quantity]) => ({ orderItemId, quantity })
        );
    }

    private normalizeBuyerId(value: string | null): string {
        const buyerId = String(value ?? "").trim();

        if (!buyerId) {
            throw new HttpError(
                400,
                "Buyer identification is required for a fiscal refund."
            );
        }

        if (buyerId.length > 20 || !/^\d{2}:[^:\s\r\n]{1,17}$/.test(buyerId)) {
            throw new HttpError(
                400,
                "Buyer identification must use the TaxCore code:value format and be at most 20 characters."
            );
        }

        return buyerId;
    }

    private normalizeReason(value: string | null): string | null {
        if (value === null) {
            return null;
        }

        const reason = String(value).trim();

        if (!reason) {
            return null;
        }

        if (reason.length > 500) {
            throw new HttpError(400, "Refund reason is too long.");
        }

        return reason;
    }

    private validateIdempotencyKey(value: string): void {
        if (!IDEMPOTENCY_KEY_PATTERN.test(value)) {
            throw new HttpError(
                400,
                "Idempotency-Key must contain 16 to 100 safe characters."
            );
        }
    }

    private validatePositiveId(value: number, label: string): void {
        if (!Number.isInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${label}.`);
        }
    }

    private async toView(refund: RefundRecord): Promise<RefundView> {
        return {
            ...refund,
            items: await this.refunds.findItems(refund.refundId)
        };
    }
}

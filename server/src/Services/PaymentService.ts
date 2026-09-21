import {
    createHmac,
    randomUUID
} from "crypto";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    InventoryReservationStatus,
    OrderStatus,
    PaymentMethod,
    PaymentStatus
} from "../Domain/enums/OrderStatus";
import { Order } from "../Domain/models/Order";
import {
    IPaymentRepository,
    PaymentRecord
} from "../Domain/repositories/IPaymentRepository";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import {
    IPaymentGateway,
    PaymentCheckoutInstruction,
    PaymentWebhookEvent
} from "../Integrations/payment/IPaymentGateway";
import { HttpError } from "../Middleware/errorMiddleware";
import { env } from "../config/env";
import { decimalToMinor } from "../utils/money";
import { sha256 } from "../utils/security";
import { enqueueFiscalSaleJob } from "./FiscalJobQueue";
import { EmailService } from "./EmailService";

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{16,100}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const PROVIDER_REFERENCE_PATTERN = /^[A-Za-z0-9-]{1,78}$/;

export type PaymentView = {
    paymentId: number;
    orderId: number;
    provider: string;
    providerPaymentId: string | null;
    providerOrderReference: string | null;
    amount: string;
    currency: string;
    status: PaymentStatus;
    failureReason: string | null;
    paidAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

export type PaymentCheckoutResult = {
    payment: PaymentView;
    checkout: PaymentCheckoutInstruction | null;
};

export type WebhookProcessingResult = {
    accepted: boolean;
    duplicate: boolean;
    outcome:
        | "pending"
        | "paid"
        | "failed"
        | "ignored"
        | "requires_refund";
    orderId: number | null;
};

type PaymentOrderRow = RowDataPacket & {
    payment_id: number;
    payment_order_id: number;
    payment_status: PaymentStatus;
    payment_amount: string;
    payment_currency: string;
    provider_payment_id: string | null;
    provider_order_reference: string | null;

    order_number: string;
    order_total_amount: string;
    order_currency: string;
    order_payment_status: PaymentStatus;
    order_status: OrderStatus;
    order_payment_method: PaymentMethod;
};

type ReservationCountRow = RowDataPacket & {
    item_count: number;
    reservation_count: number;
};

type ReservationIdRow = RowDataPacket & {
    reservation_id: number;
};

export class PaymentService {
    public constructor(
        private db: Pool,
        private payments: IPaymentRepository,
        private orders: IOrderRepository,
        private gateway: IPaymentGateway,
        private emailService: EmailService
    ) {}

    public async startCheckout(
        requesterUserId: number,
        orderId: number,
        idempotencyKey: string,
        isAdmin = false
    ): Promise<PaymentCheckoutResult> {
        this.validatePositiveId(requesterUserId, "user id");
        this.validatePositiveId(orderId, "order id");
        this.validateIdempotencyKey(idempotencyKey);

        const order = await this.requireAccessibleOrder(
            requesterUserId,
            orderId,
            isAdmin
        );

        if (order.paymentMethod !== PaymentMethod.CARD) {
            throw new HttpError(
                409,
                "This order does not use card payment."
            );
        }

        if (order.status === OrderStatus.CANCELLED) {
            throw new HttpError(
                409,
                "Cancelled order cannot start a payment."
            );
        }

        if (order.paymentStatus === PaymentStatus.PAID) {
            const paidPayment = await this.payments.findByOrderId(orderId);

            if (!paidPayment) {
                throw new Error(
                    "Paid card order does not have a payment record."
                );
            }

            return {
                payment: this.toView(paidPayment),
                checkout: null
            };
        }

        await this.ensureActiveReservation(orderId);
        await this.startPaymentReservationWindow(orderId);
        await this.ensureActiveReservation(orderId);

        const byKey = await this.payments.findByIdempotencyKey(
            idempotencyKey
        );

        if (byKey) {
            if (byKey.orderId !== orderId) {
                throw new HttpError(
                    409,
                    "Idempotency key is already used for another order."
                );
            }

            return this.resumeExistingPayment(order, byKey);
        }

        const latest = await this.payments.findByOrderId(orderId);

        if (latest?.status === PaymentStatus.PAID) {
            return {
                payment: this.toView(latest),
                checkout: null
            };
        }

        if (latest?.status === PaymentStatus.PENDING) {
            return this.resumeExistingPayment(order, latest);
        }

        let payment: PaymentRecord;

        try {
            payment = await this.payments.create({
                orderId,
                provider: this.gateway.name,
                idempotencyKey,
                amount: order.totalAmount,
                currency: order.currency,
                status: PaymentStatus.PENDING
            });
        } catch (error) {
            if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                const raced = await this.payments.findByIdempotencyKey(
                    idempotencyKey
                );

                if (raced && raced.orderId === orderId) {
                    return this.resumeExistingPayment(order, raced);
                }
            }

            throw error;
        }

        const providerOrderReference =
            this.buildProviderOrderReference(payment);

        await this.payments.setProviderOrderReference(
            payment.paymentId,
            providerOrderReference
        );

        const refreshed = await this.payments.findById(payment.paymentId);

        if (!refreshed) {
            throw new Error("Payment could not be reloaded.");
        }

        await this.orders.updatePaymentStatus(
            orderId,
            PaymentStatus.PENDING
        );

        return this.initializeProviderPayment(order, refreshed);
    }

    public async getPaymentForOrder(
        requesterUserId: number,
        orderId: number,
        isAdmin = false
    ): Promise<PaymentView | null> {
        this.validatePositiveId(requesterUserId, "user id");
        this.validatePositiveId(orderId, "order id");

        await this.requireAccessibleOrder(
            requesterUserId,
            orderId,
            isAdmin
        );

        const payment = await this.payments.findByOrderId(orderId);
        return payment ? this.toView(payment) : null;
    }

    public async handleWebhook(
        rawBody: Buffer,
        headers: Record<string, string | string[] | undefined>
    ): Promise<WebhookProcessingResult> {
        if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
            throw new HttpError(400, "Webhook body is required.");
        }

        let event: PaymentWebhookEvent;

        try {
            event = await this.gateway.verifyWebhook(rawBody, headers);
        } catch (error) {
            if (env.NODE_ENV !== "production") {
                console.error(
                    "Payment webhook verification failed",
                    error
                );
            }

            throw new HttpError(401, "Invalid payment webhook.");
        }

        this.validateWebhookEvent(event);
        event = await this.confirmWebhookWithGateway(event);
        this.validateWebhookEvent(event);

        const payloadHash = sha256(rawBody);
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            try {
                await connection.query<ResultSetHeader>(
                    `
                    INSERT INTO payment_webhook_events
                    (
                        provider,
                        provider_event_id,
                        payload_sha256
                    )
                    VALUES (?, ?, ?)
                    `,
                    [
                        this.gateway.name,
                        event.eventId,
                        payloadHash
                    ]
                );
            } catch (error) {
                if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                    await connection.commit();

                    return {
                        accepted: true,
                        duplicate: true,
                        outcome: "ignored",
                        orderId: null
                    };
                }

                throw error;
            }

            const [rows] = await connection.query<PaymentOrderRow[]>(
                `
                SELECT
                    p.payment_id,
                    p.order_id AS payment_order_id,
                    p.status AS payment_status,
                    p.amount AS payment_amount,
                    p.currency AS payment_currency,
                    p.provider_payment_id,
                    p.provider_order_reference,

                    o.order_number,
                    o.total_amount AS order_total_amount,
                    o.currency AS order_currency,
                    o.payment_status AS order_payment_status,
                    o.status AS order_status,
                    o.payment_method AS order_payment_method
                FROM payments p
                INNER JOIN orders o
                    ON o.order_id = p.order_id
                WHERE p.provider = ?
                  AND p.provider_order_reference = ?
                LIMIT 1
                FOR UPDATE
                `,
                [
                    this.gateway.name,
                    event.orderReference
                ]
            );

            if (rows.length === 0) {
                await this.finishWebhookEvent(
                    connection,
                    event.eventId,
                    "Unknown provider order reference."
                );

                await connection.commit();

                return {
                    accepted: true,
                    duplicate: false,
                    outcome: "ignored",
                    orderId: null
                };
            }

            const row = rows[0];
            const validationError = this.validateWebhookAgainstOrder(
                event,
                row
            );

            if (validationError) {
                await this.finishWebhookEvent(
                    connection,
                    event.eventId,
                    validationError
                );

                await connection.commit();

                return {
                    accepted: true,
                    duplicate: false,
                    outcome: "ignored",
                    orderId: row.payment_order_id
                };
            }

            if (!row.provider_payment_id) {
                await connection.query<ResultSetHeader>(
                    `
                    UPDATE payments
                    SET provider_payment_id = ?
                    WHERE payment_id = ?
                      AND provider_payment_id IS NULL
                    `,
                    [event.providerPaymentId, row.payment_id]
                );
            }

            let outcome: WebhookProcessingResult["outcome"];

            if (event.status === "pending") {
                outcome = "pending";
            } else if (event.status === "paid") {
                outcome = await this.applyPaidWebhook(
                    connection,
                    row
                );
            } else {
                outcome = await this.applyFailedWebhook(
                    connection,
                    row
                );
            }

            if (outcome === "paid") {
                await enqueueFiscalSaleJob(
                    connection,
                    row.payment_order_id
                );
            }

            await this.finishWebhookEvent(
                connection,
                event.eventId,
                null
            );

            await connection.commit();

            if (outcome === "paid" || outcome === "failed") {
                const refreshedOrder = await this.orders.findById(
                    row.payment_order_id
                );

                if (refreshedOrder) {
                    try {
                        if (outcome === "paid") {
                            await this.emailService.sendPaymentPaid(
                                refreshedOrder
                            );
                        } else {
                            await this.emailService.sendPaymentFailed(
                                refreshedOrder
                            );
                        }
                    } catch (emailError) {
                        if (env.NODE_ENV !== "production") {
                            console.error(
                                "Failed to queue payment email",
                                row.payment_order_id,
                                emailError
                            );
                        }
                    }
                }
            }

            return {
                accepted: true,
                duplicate: false,
                outcome,
                orderId: row.payment_order_id
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async simulateMockWebhook(
        providerPaymentId: string,
        status: "paid" | "failed"
    ): Promise<WebhookProcessingResult> {
        if (
            env.NODE_ENV === "production" ||
            this.gateway.name !== "mock"
        ) {
            throw new HttpError(404, "Not found.");
        }

        if (!env.PAYMENT_WEBHOOK_SECRET) {
            throw new Error("PAYMENT_WEBHOOK_SECRET is not configured.");
        }

        const payment = await this.payments.findByProviderPaymentId(
            this.gateway.name,
            providerPaymentId
        );

        if (!payment || !payment.providerOrderReference) {
            throw new HttpError(404, "Mock payment not found.");
        }

        const event: PaymentWebhookEvent = {
            eventId: `mock_event_${randomUUID()}`,
            providerPaymentId,
            orderReference: payment.providerOrderReference,
            status,
            amount: payment.amount,
            currency: payment.currency
        };

        const rawBody = Buffer.from(
            JSON.stringify(event),
            "utf8"
        );

        const signature = createHmac(
            "sha256",
            env.PAYMENT_WEBHOOK_SECRET
        )
            .update(rawBody)
            .digest("hex");

        return this.handleWebhook(rawBody, {
            "content-type": "application/json",
            "x-angling-signature": signature
        });
    }

    public isMockGateway(): boolean {
        return (
            env.NODE_ENV !== "production" &&
            this.gateway.name === "mock"
        );
    }

    private async confirmWebhookWithGateway(
        event: PaymentWebhookEvent
    ): Promise<PaymentWebhookEvent> {
        if (
            event.status !== "paid" ||
            !this.gateway.inquirePayment
        ) {
            return event;
        }

        // OTP REST credentials are mandatory in production. During local
        // development they may be intentionally absent; in that case the
        // mock gateway should normally be used instead.
        if (
            this.gateway.name === "otp" &&
            (
                !env.OTP_API_BASE_URL ||
                !env.OTP_API_KEY ||
                !env.OTP_API_SECRET
            )
        ) {
            if (env.NODE_ENV === "production") {
                throw new HttpError(
                    503,
                    "Payment verification is temporarily unavailable."
                );
            }

            return event;
        }

        let inquiry;

        try {
            inquiry = await this.gateway.inquirePayment(
                event.providerPaymentId
            );
        } catch (error) {
            if (env.NODE_ENV !== "production") {
                console.error(
                    "Payment transaction inquiry failed",
                    error
                );
            }

            throw new HttpError(
                503,
                "Payment verification is temporarily unavailable."
            );
        }

        if (
            inquiry.providerPaymentId !== event.providerPaymentId
        ) {
            throw new HttpError(
                409,
                "Payment transaction mismatch."
            );
        }

        if (
            !inquiry.orderReference ||
            !inquiry.amount ||
            !inquiry.currency
        ) {
            throw new HttpError(
                503,
                "Payment verification returned incomplete data."
            );
        }

        return {
            ...event,
            orderReference: inquiry.orderReference,
            status: inquiry.status,
            amount: inquiry.amount,
            currency: inquiry.currency
        };
    }

    private async resumeExistingPayment(
        order: Order,
        payment: PaymentRecord
    ): Promise<PaymentCheckoutResult> {
        if (payment.status === PaymentStatus.PAID) {
            return {
                payment: this.toView(payment),
                checkout: null
            };
        }

        if (payment.status === PaymentStatus.FAILED) {
            return {
                payment: this.toView(payment),
                checkout: null
            };
        }

        const existingCheckout = this.parseCheckout(payment.checkoutJson);

        if (existingCheckout) {
            return {
                payment: this.toView(payment),
                checkout: existingCheckout
            };
        }

        return this.initializeProviderPayment(order, payment);
    }

    private async initializeProviderPayment(
        order: Order,
        payment: PaymentRecord
    ): Promise<PaymentCheckoutResult> {
        try {
            const providerOrderReference =
                payment.providerOrderReference ??
                this.buildProviderOrderReference(payment);

            if (!payment.providerOrderReference) {
                await this.payments.setProviderOrderReference(
                    payment.paymentId,
                    providerOrderReference
                );
            }

            const started = await this.gateway.startPayment({
                orderId: order.id,
                providerOrderReference,
                amount: order.totalAmount,
                currency: order.currency,
                customerName: order.customerName,
                customerEmail: order.customerEmail,
                customerPhone: order.customerPhone,
                addressLine: order.addressLine,
                city: order.city,
                postalCode: order.postalCode,
                countryCode: order.countryCode,
                idempotencyKey: payment.idempotencyKey
            });

            this.validateCheckout(started.checkout);

            if (
                started.providerPaymentId &&
                started.providerPaymentId.length > 180
            ) {
                throw new Error(
                    "Payment provider returned an invalid payment id."
                );
            }

            const checkoutUrl =
                started.checkout.type === "redirect"
                    ? started.checkout.url
                    : null;

            await this.payments.attachCheckout(
                payment.paymentId,
                started.providerPaymentId,
                checkoutUrl,
                JSON.stringify(started.checkout)
            );

            const updated = await this.payments.findById(
                payment.paymentId
            );

            if (!updated) {
                throw new Error("Payment could not be reloaded.");
            }

            return {
                payment: this.toView(updated),
                checkout: started.checkout
            };
        } catch (error) {
            if (env.NODE_ENV !== "production") {
                console.error(
                    "Payment initialization failed",
                    error
                );
            }

            await this.payments.updateStatus(
                payment.paymentId,
                PaymentStatus.FAILED,
                "Payment provider initialization failed."
            );

            await this.orders.updatePaymentStatus(
                order.id,
                PaymentStatus.FAILED
            );

            throw new HttpError(
                502,
                "Payment provider is temporarily unavailable."
            );
        }
    }

    private async applyPaidWebhook(
        connection: Awaited<ReturnType<Pool["getConnection"]>>,
        row: PaymentOrderRow
    ): Promise<WebhookProcessingResult["outcome"]> {
        if (row.payment_status === PaymentStatus.PAID) {
            return "paid";
        }

        await connection.query<ResultSetHeader>(
            `
            UPDATE payments
            SET status = ?,
                failure_reason = NULL,
                paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP)
            WHERE payment_id = ?
            `,
            [PaymentStatus.PAID, row.payment_id]
        );

        await connection.query<ResultSetHeader>(
            `
            UPDATE payments
            SET status = ?,
                failure_reason = 'Superseded by another successful payment.'
            WHERE order_id = ?
              AND payment_id <> ?
              AND status = ?
            `,
            [
                PaymentStatus.FAILED,
                row.payment_order_id,
                row.payment_id,
                PaymentStatus.PENDING
            ]
        );

        const alreadyPaidByAnotherAttempt =
            row.order_payment_status === PaymentStatus.PAID;

        const cancelledOrder =
            row.order_status === OrderStatus.CANCELLED;

        if (alreadyPaidByAnotherAttempt || cancelledOrder) {
            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET payment_status = ?
                WHERE order_id = ?
                `,
                [PaymentStatus.PAID, row.payment_order_id]
            );

            await this.enqueueReconciliationJob(
                connection,
                row,
                alreadyPaidByAnotherAttempt
                    ? "duplicate_successful_payment"
                    : "late_payment_cancelled"
            );

            return "requires_refund";
        }

        const [reservationRows] =
            await connection.query<ReservationIdRow[]>(
                `
                SELECT reservation_id
                FROM inventory_reservations
                WHERE order_id = ?
                  AND status = ?
                FOR UPDATE
                `,
                [
                    row.payment_order_id,
                    InventoryReservationStatus.ACTIVE
                ]
            );

        const [itemCountRows] = await connection.query<
            (RowDataPacket & { item_count: number })[]
        >(
            `
            SELECT COUNT(*) AS item_count
            FROM order_items
            WHERE order_id = ?
            `,
            [row.payment_order_id]
        );

        const itemCount = Number(itemCountRows[0]?.item_count ?? 0);

        if (
            reservationRows.length === 0 ||
            itemCount === 0 ||
            reservationRows.length !== itemCount
        ) {
            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET payment_status = ?
                WHERE order_id = ?
                `,
                [PaymentStatus.PAID, row.payment_order_id]
            );

            await this.enqueueReconciliationJob(
                connection,
                row,
                "late_payment_stock_released"
            );

            return "requires_refund";
        }

        await connection.query<ResultSetHeader>(
            `
            UPDATE orders
            SET payment_status = ?,
                status = ?
            WHERE order_id = ?
            `,
            [
                PaymentStatus.PAID,
                OrderStatus.CONFIRMED,
                row.payment_order_id
            ]
        );

        await connection.query<ResultSetHeader>(
            `
            UPDATE inventory_reservations
            SET status = ?,
                consumed_at = COALESCE(consumed_at, CURRENT_TIMESTAMP),
                released_at = NULL,
                release_reason = NULL
            WHERE order_id = ?
              AND status = ?
            `,
            [
                InventoryReservationStatus.CONSUMED,
                row.payment_order_id,
                InventoryReservationStatus.ACTIVE
            ]
        );

        return "paid";
    }

    private async enqueueReconciliationJob(
        connection: Awaited<ReturnType<Pool["getConnection"]>>,
        row: PaymentOrderRow,
        reason:
            | "late_payment_cancelled"
            | "late_payment_stock_released"
            | "duplicate_successful_payment"
    ): Promise<void> {
        await connection.query<ResultSetHeader>(
            `INSERT INTO payment_reconciliation_jobs
                (payment_id, order_id, reason, status)
             VALUES (?, ?, ?, 'pending')
             ON DUPLICATE KEY UPDATE
                reason = VALUES(reason),
                status = CASE
                    WHEN status = 'resolved' THEN status
                    ELSE 'pending'
                END,
                last_error = NULL`,
            [row.payment_id, row.payment_order_id, reason]
        );
    }

    private async applyFailedWebhook(
        connection: Awaited<ReturnType<Pool["getConnection"]>>,
        row: PaymentOrderRow
    ): Promise<WebhookProcessingResult["outcome"]> {
        if (row.payment_status === PaymentStatus.PAID) {
            return "ignored";
        }

        await connection.query<ResultSetHeader>(
            `
            UPDATE payments
            SET status = ?,
                failure_reason = 'Payment provider reported failure.'
            WHERE payment_id = ?
            `,
            [PaymentStatus.FAILED, row.payment_id]
        );

        if (row.order_payment_status !== PaymentStatus.PAID) {
            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET payment_status = ?
                WHERE order_id = ?
                `,
                [PaymentStatus.FAILED, row.payment_order_id]
            );
        }

        // The reservation intentionally stays active until its normal expiry.
        // This allows the customer to retry payment without losing the cart,
        // while still preventing overselling.
        return "failed";
    }

    private async finishWebhookEvent(
        connection: Awaited<ReturnType<Pool["getConnection"]>>,
        eventId: string,
        processingError: string | null
    ): Promise<void> {
        await connection.query<ResultSetHeader>(
            `
            UPDATE payment_webhook_events
            SET processed_at = CURRENT_TIMESTAMP,
                processing_error = ?
            WHERE provider = ?
              AND provider_event_id = ?
            `,
            [processingError, this.gateway.name, eventId]
        );
    }

    private validateWebhookAgainstOrder(
        event: PaymentWebhookEvent,
        row: PaymentOrderRow
    ): string | null {
        if (row.order_payment_method !== PaymentMethod.CARD) {
            return "Notification points to a non-card order.";
        }

        if (
            !row.provider_order_reference ||
            event.orderReference !== row.provider_order_reference
        ) {
            return "Provider order reference mismatch.";
        }

        if (
            row.provider_payment_id &&
            row.provider_payment_id !== event.providerPaymentId
        ) {
            return "Provider payment id mismatch.";
        }

        if (
            event.currency.toUpperCase() !== row.payment_currency ||
            event.currency.toUpperCase() !== row.order_currency
        ) {
            return "Currency mismatch.";
        }

        try {
            const eventAmount = decimalToMinor(event.amount);
            const paymentAmount = decimalToMinor(row.payment_amount);
            const orderAmount = decimalToMinor(row.order_total_amount);

            if (
                eventAmount !== paymentAmount ||
                eventAmount !== orderAmount
            ) {
                return "Amount mismatch.";
            }
        } catch {
            return "Invalid amount format.";
        }

        return null;
    }

    private validateWebhookEvent(
        event: PaymentWebhookEvent
    ): void {
        if (
            !event.eventId ||
            event.eventId.length > 180 ||
            !event.providerPaymentId ||
            event.providerPaymentId.length > 180 ||
            !event.orderReference ||
            !PROVIDER_REFERENCE_PATTERN.test(event.orderReference) ||
            !CURRENCY_PATTERN.test(event.currency.toUpperCase()) ||
            (
                event.status !== "pending" &&
                event.status !== "paid" &&
                event.status !== "failed"
            )
        ) {
            throw new HttpError(400, "Invalid payment webhook payload.");
        }

        try {
            decimalToMinor(event.amount);
        } catch {
            throw new HttpError(400, "Invalid payment amount.");
        }
    }

    private async requireAccessibleOrder(
        requesterUserId: number,
        orderId: number,
        isAdmin: boolean
    ): Promise<Order> {
        const order = await this.orders.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (!isAdmin && order.userId !== requesterUserId) {
            throw new HttpError(404, "Order not found.");
        }

        return order;
    }

    private async startPaymentReservationWindow(
        orderId: number
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE inventory_reservations
            SET payment_started_at = CURRENT_TIMESTAMP,
                expires_at = LEAST(
                    DATE_ADD(created_at, INTERVAL ? MINUTE),
                    GREATEST(
                        expires_at,
                        DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? MINUTE)
                    )
                )
            WHERE order_id = ?
              AND status = ?
              AND expires_at > CURRENT_TIMESTAMP
              AND payment_started_at IS NULL
            `,
            [
                env.RESERVATION_MAX_MINUTES,
                env.PAYMENT_RESERVATION_GRACE_MINUTES,
                orderId,
                InventoryReservationStatus.ACTIVE
            ]
        );
    }

    private async ensureActiveReservation(orderId: number): Promise<void> {
        const [rows] = await this.db.query<ReservationCountRow[]>(
            `
            SELECT
                (
                    SELECT COUNT(*)
                    FROM order_items
                    WHERE order_id = ?
                ) AS item_count,
                (
                    SELECT COUNT(*)
                    FROM inventory_reservations
                    WHERE order_id = ?
                      AND status = ?
                      AND expires_at > CURRENT_TIMESTAMP
                ) AS reservation_count
            `,
            [
                orderId,
                orderId,
                InventoryReservationStatus.ACTIVE
            ]
        );

        const itemCount = Number(rows[0]?.item_count ?? 0);
        const reservationCount = Number(
            rows[0]?.reservation_count ?? 0
        );

        if (
            itemCount === 0 ||
            reservationCount === 0 ||
            reservationCount !== itemCount
        ) {
            throw new HttpError(
                409,
                "The complete stock reservation for this order has expired. Create a new order before paying."
            );
        }
    }

    private buildProviderOrderReference(
        payment: PaymentRecord
    ): string {
        const reference = `AM-${payment.orderId}-${payment.paymentId}`;

        if (!PROVIDER_REFERENCE_PATTERN.test(reference)) {
            throw new Error("Could not build a valid provider order reference.");
        }

        return reference;
    }

    private validateCheckout(
        checkout: PaymentCheckoutInstruction
    ): void {
        if (checkout.type === "redirect") {
            const url = new URL(checkout.url);

            if (
                url.protocol !== "https:" &&
                !(env.NODE_ENV !== "production" && url.protocol === "http:")
            ) {
                throw new Error("Invalid payment redirect URL.");
            }

            return;
        }

        const action = new URL(checkout.action);

        if (action.protocol !== "https:") {
            throw new Error("Payment form action must use HTTPS.");
        }

        const entries = Object.entries(checkout.fields);

        if (entries.length === 0 || entries.length > 100) {
            throw new Error("Invalid payment form fields.");
        }

        for (const [key, value] of entries) {
            if (
                !key ||
                key.length > 100 ||
                typeof value !== "string" ||
                value.length > 4000
            ) {
                throw new Error("Invalid payment form field.");
            }
        }
    }

    private parseCheckout(
        value: string | null
    ): PaymentCheckoutInstruction | null {
        if (!value) {
            return null;
        }

        try {
            const parsed = JSON.parse(value) as unknown;

            if (!parsed || typeof parsed !== "object") {
                return null;
            }

            const record = parsed as Record<string, unknown>;

            if (
                record.type === "redirect" &&
                typeof record.url === "string"
            ) {
                const checkout: PaymentCheckoutInstruction = {
                    type: "redirect",
                    url: record.url
                };

                this.validateCheckout(checkout);
                return checkout;
            }

            if (
                record.type === "form_post" &&
                typeof record.action === "string" &&
                record.fields &&
                typeof record.fields === "object" &&
                !Array.isArray(record.fields)
            ) {
                const fields: Record<string, string> = {};

                for (const [key, fieldValue] of Object.entries(
                    record.fields as Record<string, unknown>
                )) {
                    if (typeof fieldValue !== "string") {
                        return null;
                    }

                    fields[key] = fieldValue;
                }

                const checkout: PaymentCheckoutInstruction = {
                    type: "form_post",
                    action: record.action,
                    fields
                };

                this.validateCheckout(checkout);
                return checkout;
            }
        } catch {
            return null;
        }

        return null;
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

    private toView(payment: PaymentRecord): PaymentView {
        return {
            paymentId: payment.paymentId,
            orderId: payment.orderId,
            provider: payment.provider,
            providerPaymentId: payment.providerPaymentId,
            providerOrderReference: payment.providerOrderReference,
            amount: payment.amount,
            currency: payment.currency,
            status: payment.status,
            failureReason: payment.failureReason,
            paidAt: payment.paidAt,
            createdAt: payment.createdAt,
            updatedAt: payment.updatedAt
        };
    }

}

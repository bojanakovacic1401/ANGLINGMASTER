import { runTransaction } from "../Database/transaction";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    PaymentMethod,
    PaymentStatus,
    OrderStatus,
    ShippingMethod
} from "../Domain/enums/OrderStatus";
import { ShipmentStatus } from "../Domain/enums/Shipping";
import {
    Shipment,
    ShipmentWithEvents
} from "../Domain/models/Shipment";
import { IAuditRepository } from "../Domain/repositories/IAuditRepository";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import { IShipmentRepository } from "../Domain/repositories/IShipmentRepository";
import { IShippingProvider } from "../Integrations/shipping/IShippingProvider";
import { HttpError } from "../Middleware/errorMiddleware";
import { env } from "../config/env";
import { EmailService } from "./EmailService";
import { enqueueFiscalSaleJob } from "./FiscalJobQueue";

export type CreateShipmentInput = {
    carrier: string;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
};

export type UpdateShipmentStatusInput = {
    status: ShipmentStatus;
    description?: string | null;
    location?: string | null;
    occurredAt?: string | null;
};

type LockedOrderRow = RowDataPacket & {
    order_id: number;
    order_number: string;
    user_id: number | null;
    customer_name: string;
    customer_phone: string;
    address_line: string | null;
    city: string | null;
    postal_code: string | null;
    country_code: string;
    total_amount: string;
    currency: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    payment_method: PaymentMethod;
    shipping_method: ShippingMethod;
};

type LockedShipmentRow = RowDataPacket & {
    shipment_id: number;
    order_id: number;
    status: ShipmentStatus;
    is_current: number | boolean;
    created_at: Date;
};

type IdRow = RowDataPacket & {
    shipment_id: number;
};

type ShipmentIdempotencyRow = RowDataPacket & {
    shipment_id: number;
    order_id: number;
};

const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9._:-]{16,100}$/;

export class ShippingService {
    public constructor(
        private db: Pool,
        private orderRepository: IOrderRepository,
        private shipmentRepository: IShipmentRepository,
        private shippingProvider: IShippingProvider,
        private emailService: EmailService,
        private auditRepository: IAuditRepository
    ) {}

    public async createShipment(
        orderId: number,
        actorUserId: number,
        input: CreateShipmentInput,
        idempotencyKey: string
    ): Promise<ShipmentWithEvents> {
        this.validatePositiveId(orderId, "order id");
        this.validatePositiveId(actorUserId, "actor user id");
        this.validateIdempotencyKey(idempotencyKey);

        const carrier = this.requiredText(input.carrier, "carrier", 80);
        const trackingNumber = this.optionalText(
            input.trackingNumber,
            "tracking number",
            120
        );
        const trackingUrl = this.validateTrackingUrl(input.trackingUrl);

        const existing = await this.findByCreateIdempotencyKey(idempotencyKey);
        if (existing) {
            if (existing.orderId !== orderId) {
                throw new HttpError(
                    409,
                    "Idempotency key was already used for another order."
                );
            }

            return this.getShipmentWithEvents(existing.shipmentId);
        }

        const order = await this.orderRepository.findById(orderId);
        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        this.assertOrderCanHaveShipment(order.shippingMethod, order.status);
        this.assertPaymentAllowsShipment(
            order.paymentMethod,
            order.paymentStatus
        );

        if (!order.addressLine || !order.city || !order.postalCode) {
            throw new HttpError(
                409,
                "Delivery order is missing a complete delivery address."
            );
        }

        const cashOnDeliveryAmount =
            order.paymentMethod === PaymentMethod.CASH &&
            order.paymentStatus !== PaymentStatus.PAID
                ? order.totalAmount
                : "0.00";

        const providerShipment = await this.shippingProvider.createShipment({
            idempotencyKey,
            orderId: order.id,
            orderNumber: order.orderNumber,
            recipient: {
                name: order.customerName,
                phone: order.customerPhone,
                addressLine: order.addressLine,
                city: order.city,
                postalCode: order.postalCode,
                countryCode: order.countryCode
            },
            carrier,
            trackingNumber,
            trackingUrl,
            cashOnDeliveryAmount,
            currency: "RSD"
        });

        // In manual mode the merchant enters the tracking number only after
        // creating/handing over the parcel in the courier system. Therefore
        // saving that tracking number also means "sent" and avoids another
        // redundant admin click. API-based providers can still start at
        // label_created and advance from provider events.
        const initialStatus = this.shippingProvider.name === "manual"
            ? ShipmentStatus.IN_TRANSIT
            : ShipmentStatus.LABEL_CREATED;

        let shipmentId = 0;
        let createdEventId = 0;
        let createdNew = false;

        try {
            await runTransaction(this.db, async connection => {
                shipmentId = 0;
                createdEventId = 0;
                createdNew = false;

                const [lockedOrders] = await connection.query<LockedOrderRow[]>(
                    `
                    SELECT
                        order_id,
                        order_number,
                        user_id,
                        customer_name,
                        customer_phone,
                        address_line,
                        city,
                        postal_code,
                        country_code,
                        total_amount,
                        currency,
                        status,
                        payment_status,
                        payment_method,
                        shipping_method
                    FROM orders
                    WHERE order_id = ?
                    FOR UPDATE
                    `,
                    [orderId]
                );

                if (lockedOrders.length === 0) {
                    throw new HttpError(404, "Order not found.");
                }

                const lockedOrder = lockedOrders[0];
                const [idempotentRows] = await connection.query<ShipmentIdempotencyRow[]>(
                    `
                    SELECT shipment_id, order_id
                    FROM shipments
                    WHERE idempotency_key = ?
                    LIMIT 1 FOR UPDATE
                    `,
                    [idempotencyKey]
                );

                if (idempotentRows.length > 0) {
                    if (idempotentRows[0].order_id !== orderId) {
                        throw new HttpError(
                            409,
                            "Idempotency key was already used for another order."
                        );
                    }

                    shipmentId = idempotentRows[0].shipment_id;
                    return;
                }

                this.assertOrderCanHaveShipment(
                    lockedOrder.shipping_method,
                    lockedOrder.status
                );
                this.assertPaymentAllowsShipment(
                    lockedOrder.payment_method,
                    lockedOrder.payment_status
                );

                const [currentRows] = await connection.query<IdRow[]>(
                    `
                    SELECT shipment_id
                    FROM shipments
                    WHERE order_id = ?
                      AND is_current = TRUE
                    LIMIT 1
                    FOR UPDATE
                    `,
                    [orderId]
                );

                if (currentRows.length > 0) {
                    throw new HttpError(
                        409,
                        "Order already has a current shipment."
                    );
                }

                const occurredAt = new Date();

                const [result] = await connection.query<ResultSetHeader>(
                    `
                    INSERT INTO shipments
                    (
                        order_id,
                        provider,
                        provider_shipment_id,
                        idempotency_key,
                        carrier,
                        tracking_number,
                        tracking_url,
                        cash_on_delivery_amount,
                        currency,
                        status,
                        is_current,
                        last_event_at,
                        shipped_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RSD', ?, TRUE, ?, ?)
                    `,
                    [
                        orderId,
                        this.shippingProvider.name,
                        providerShipment.providerShipmentId,
                        idempotencyKey,
                        providerShipment.carrier,
                        providerShipment.trackingNumber,
                        providerShipment.trackingUrl,
                        cashOnDeliveryAmount,
                        initialStatus,
                        occurredAt,
                        initialStatus === ShipmentStatus.IN_TRANSIT ? occurredAt : null
                    ]
                );

                shipmentId = result.insertId;
                createdNew = true;

                const [eventResult] = await connection.query<ResultSetHeader>(
                    `
                    INSERT INTO shipment_events
                    (
                        shipment_id,
                        idempotency_key,
                        status,
                        description,
                        location,
                        occurred_at
                    )
                    VALUES (?, ?, ?, ?, NULL, ?)
                    `,
                    [
                        shipmentId,
                        `shipment-created:${shipmentId}`,
                        initialStatus,
                        initialStatus === ShipmentStatus.IN_TRANSIT
                            ? "Tracking number saved; parcel marked as sent."
                            : "Shipment record created.",
                        occurredAt
                    ]
                );
                createdEventId = eventResult.insertId;

                await connection.query<ResultSetHeader>(
                    `
                    UPDATE orders
                    SET
                        status = CASE
                            WHEN ? = ? THEN ?
                            WHEN status = ? THEN ?
                            ELSE status
                        END,
                        shipped_at = CASE
                            WHEN ? = ? THEN COALESCE(shipped_at, ?)
                            ELSE shipped_at
                        END,
                        carrier = ?,
                        tracking_number = ?,
                        tracking_url = ?
                    WHERE order_id = ?
                    `,
                    [
                        initialStatus,
                        ShipmentStatus.IN_TRANSIT,
                        OrderStatus.SHIPPED,
                        OrderStatus.CONFIRMED,
                        OrderStatus.PROCESSING,
                        initialStatus,
                        ShipmentStatus.IN_TRANSIT,
                        occurredAt,
                        providerShipment.carrier,
                        providerShipment.trackingNumber,
                        providerShipment.trackingUrl,
                        orderId
                    ]
                );

                if (
                    initialStatus === ShipmentStatus.IN_TRANSIT &&
                    env.FISCAL_COD_SALE_TRIGGER === "dispatch" &&
                    lockedOrder.payment_method === PaymentMethod.CASH &&
                    lockedOrder.shipping_method === ShippingMethod.DELIVERY
                ) {
                    await enqueueFiscalSaleJob(connection, orderId);
                }

            });
        } catch (error) {

            if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                const duplicate = await this.findByCreateIdempotencyKey(
                    idempotencyKey
                );

                if (duplicate) {
                    if (duplicate.orderId !== orderId) {
                        throw new HttpError(
                            409,
                            "Idempotency key was already used for another order."
                        );
                    }

                    return this.getShipmentWithEvents(duplicate.shipmentId);
                }
            }

            throw error;
        }

        const createdShipment = await this.getShipmentWithEvents(shipmentId);

        if (createdNew) {
            if (initialStatus === ShipmentStatus.IN_TRANSIT && createdEventId > 0) {
                const refreshedOrder = await this.orderRepository.findById(orderId);
                if (refreshedOrder) {
                    try {
                        await this.emailService.sendShipmentUpdate(
                            refreshedOrder,
                            createdShipment.shipment,
                            createdEventId
                        );
                    } catch (emailError) {
                        console.error(
                            "Failed to queue initial shipping email",
                            shipmentId,
                            emailError
                        );
                    }
                }
            }

            await this.safeAudit({
                actorUserId,
                action: "shipment.created",
                entityType: "shipment",
                entityId: String(shipmentId),
                metadata: {
                    orderId,
                    provider: this.shippingProvider.name,
                    carrier: providerShipment.carrier,
                    trackingNumber: providerShipment.trackingNumber,
                    initialStatus
                }
            });
        }

        return createdShipment;
    }

    public async updateShipmentStatus(
        shipmentId: number,
        actorUserId: number,
        input: UpdateShipmentStatusInput,
        idempotencyKey: string
    ): Promise<ShipmentWithEvents> {
        this.validatePositiveId(shipmentId, "shipment id");
        this.validatePositiveId(actorUserId, "actor user id");
        this.validateIdempotencyKey(idempotencyKey);

        const status = input.status;
        if (!Object.values(ShipmentStatus).includes(status)) {
            throw new HttpError(400, "Invalid shipment status.");
        }

        const description = this.optionalText(
            input.description,
            "description",
            500
        );
        const location = this.optionalText(
            input.location,
            "location",
            160
        );
        const occurredAt = this.parseOccurredAt(input.occurredAt);

        const existingEventShipmentId =
            await this.findShipmentIdByEventIdempotencyKey(idempotencyKey);

        if (existingEventShipmentId !== null) {
            if (existingEventShipmentId !== shipmentId) {
                throw new HttpError(
                    409,
                    "Idempotency key was already used for another shipment."
                );
            }

            return this.getShipmentWithEvents(shipmentId);
        }

        const [targets] = await this.db.query<(RowDataPacket & { order_id: number })[]>(
            "SELECT order_id FROM shipments WHERE shipment_id = ?", [shipmentId]);
        if (!targets.length) throw new HttpError(404, "Shipment not found.");
        let orderId = 0;
        let eventId = 0;
        let changed = false;

        try {
            await runTransaction(this.db, async connection => {
                orderId = targets[0].order_id;
                eventId = 0;
                changed = false;

                const [orderRows] = await connection.query<LockedOrderRow[]>(
                    `
                    SELECT
                        order_id,
                        order_number,
                        user_id,
                        customer_name,
                        customer_phone,
                        address_line,
                        city,
                        postal_code,
                        country_code,
                        total_amount,
                        currency,
                        status,
                        payment_status,
                        payment_method,
                        shipping_method
                    FROM orders
                    WHERE order_id = ?
                    FOR UPDATE
                    `,
                    [orderId]
                );

                if (orderRows.length === 0) {
                    throw new HttpError(404, "Order not found.");
                }

                const [shipmentRows] = await connection.query<LockedShipmentRow[]>(
                    `
                    SELECT
                        shipment_id,
                        order_id,
                        status,
                        is_current,
                        created_at
                    FROM shipments
                    WHERE shipment_id = ?
                    FOR UPDATE
                    `,
                    [shipmentId]
                );

                if (shipmentRows.length === 0) {
                    throw new HttpError(404, "Shipment not found.");
                }

                const shipment = shipmentRows[0];
                orderId = shipment.order_id;

                const [replays] = await connection.query<(RowDataPacket & { shipment_id: number })[]>(
                    "SELECT shipment_id FROM shipment_events WHERE idempotency_key = ? LIMIT 1 FOR UPDATE", [idempotencyKey]);
                if (replays.length) {
                    if (replays[0].shipment_id !== shipmentId) throw new HttpError(409, "Idempotency key was already used for another shipment.");
                    return;
                }

                if (orderRows[0].status === OrderStatus.CANCELLED) {
                    throw new HttpError(
                        409,
                        "Cancelled order cannot receive shipping updates."
                    );
                }

                if (!Boolean(shipment.is_current)) {
                    throw new HttpError(
                        409,
                        "Historical shipment cannot receive new status updates."
                    );
                }

                this.assertStatusTransition(shipment.status, status);

                if (
                    occurredAt.getTime() <
                    shipment.created_at.getTime() - 5 * 60 * 1000
                ) {
                    throw new HttpError(
                        400,
                        "Shipment event cannot be before shipment creation."
                    );
                }

                const [eventResult] = await connection.query<ResultSetHeader>(
                    `
                    INSERT INTO shipment_events
                    (
                        shipment_id,
                        idempotency_key,
                        status,
                        description,
                        location,
                        occurred_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    `,
                    [
                        shipmentId,
                        idempotencyKey,
                        status,
                        description,
                        location,
                        occurredAt
                    ]
                );

                eventId = eventResult.insertId;
                changed = true;

                const isTerminalInactive =
                    status === ShipmentStatus.CANCELLED ||
                    status === ShipmentStatus.RETURNED;

                await connection.query<ResultSetHeader>(
                    `
                    UPDATE shipments
                    SET
                        status = ?,
                        is_current = ?,
                        last_event_at = GREATEST(COALESCE(last_event_at, ?), ?),
                        shipped_at = CASE
                            WHEN ? IN ('in_transit','out_for_delivery','delivered','exception','returned')
                                THEN COALESCE(shipped_at, ?)
                            ELSE shipped_at
                        END,
                        delivered_at = CASE
                            WHEN ? = 'delivered' THEN COALESCE(delivered_at, ?)
                            ELSE delivered_at
                        END,
                        cancelled_at = CASE
                            WHEN ? = 'cancelled' THEN COALESCE(cancelled_at, ?)
                            ELSE cancelled_at
                        END
                    WHERE shipment_id = ?
                    `,
                    [
                        status,
                        !isTerminalInactive,
                        occurredAt,
                        occurredAt,
                        status,
                        occurredAt,
                        status,
                        occurredAt,
                        status,
                        occurredAt,
                        shipmentId
                    ]
                );

                if (
                    status === ShipmentStatus.IN_TRANSIT ||
                    status === ShipmentStatus.OUT_FOR_DELIVERY ||
                    status === ShipmentStatus.EXCEPTION
                ) {
                    await connection.query<ResultSetHeader>(
                        `
                        UPDATE orders
                        SET
                            status = ?,
                            shipped_at = COALESCE(shipped_at, ?)
                        WHERE order_id = ?
                          AND status <> ?
                        `,
                        [
                            OrderStatus.SHIPPED,
                            occurredAt,
                            orderId,
                            OrderStatus.DELIVERED
                        ]
                    );
                } else if (status === ShipmentStatus.RETURNED) {
                    await connection.query<ResultSetHeader>(
                        `
                        UPDATE orders
                        SET
                            status = ?,
                            shipped_at = COALESCE(shipped_at, ?),
                            carrier = NULL,
                            tracking_number = NULL,
                            tracking_url = NULL
                        WHERE order_id = ?
                        `,
                        [
                            OrderStatus.PROCESSING,
                            occurredAt,
                            orderId
                        ]
                    );
                } else if (status === ShipmentStatus.DELIVERED) {
                    await connection.query<ResultSetHeader>(
                        `
                        UPDATE orders
                        SET
                            status = ?,
                            shipped_at = COALESCE(shipped_at, ?),
                            delivered_at = COALESCE(delivered_at, ?)
                        WHERE order_id = ?
                        `,
                        [
                            OrderStatus.DELIVERED,
                            occurredAt,
                            occurredAt,
                            orderId
                        ]
                    );
                } else if (status === ShipmentStatus.CANCELLED) {
                    await connection.query<ResultSetHeader>(
                        `
                        UPDATE orders
                        SET
                            status = ?,
                            carrier = NULL,
                            tracking_number = NULL,
                            tracking_url = NULL
                        WHERE order_id = ?
                        `,
                        [OrderStatus.PROCESSING, orderId]
                    );
                }

                // COD fiscal timing is an explicit compliance/business setting.
                // Different approved ESIR/accounting setups can require the sale to
                // be queued at dispatch or only when delivery is confirmed. Never
                // couple fiscalization to later carrier remittance. Queueing itself
                // is idempotent per order.
                const reachedCodFiscalTrigger =
                    env.FISCAL_COD_SALE_TRIGGER === "dispatch"
                        ? status === ShipmentStatus.IN_TRANSIT ||
                          status === ShipmentStatus.OUT_FOR_DELIVERY ||
                          status === ShipmentStatus.DELIVERED
                        : status === ShipmentStatus.DELIVERED;

                if (
                    reachedCodFiscalTrigger &&
                    orderRows[0].payment_method === PaymentMethod.CASH &&
                    orderRows[0].shipping_method === ShippingMethod.DELIVERY
                ) {
                    await enqueueFiscalSaleJob(connection, orderId);
                }

            });
        } catch (error) {

            if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                const duplicateShipmentId =
                    await this.findShipmentIdByEventIdempotencyKey(
                        idempotencyKey
                    );

                if (duplicateShipmentId === shipmentId) {
                    return this.getShipmentWithEvents(shipmentId);
                }
            }

            throw error;
        }

        const result = await this.getShipmentWithEvents(shipmentId);

        if (changed) {
            const order = await this.orderRepository.findById(orderId);

            if (order) {
                try {
                    await this.emailService.sendShipmentUpdate(
                        order,
                        result.shipment,
                        eventId
                    );
                } catch (emailError) {
                    console.error(
                        "Failed to queue shipping email",
                        shipmentId,
                        emailError
                    );
                }
            }

            await this.safeAudit({
                actorUserId,
                action: "shipment.status_changed",
                entityType: "shipment",
                entityId: String(shipmentId),
                metadata: {
                    orderId,
                    status,
                    eventId
                }
            });
        }

        return result;
    }

    public async getOrderTracking(
        orderId: number,
        requesterUserId: number,
        isAdmin = false
    ): Promise<ShipmentWithEvents[]> {
        this.validatePositiveId(orderId, "order id");
        this.validatePositiveId(requesterUserId, "requester user id");

        const order = await this.orderRepository.findById(orderId);
        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (!isAdmin && order.userId !== requesterUserId) {
            throw new HttpError(404, "Order not found.");
        }

        const shipments = await this.shipmentRepository.findByOrderId(orderId);

        return Promise.all(
            shipments.map(async (shipment) => ({
                shipment,
                events: await this.shipmentRepository.findEventsByShipmentId(
                    shipment.id
                )
            }))
        );
    }

    private async getShipmentWithEvents(
        shipmentId: number
    ): Promise<ShipmentWithEvents> {
        const shipment = await this.shipmentRepository.findById(shipmentId);

        if (!shipment) {
            throw new HttpError(404, "Shipment not found.");
        }

        const events = await this.shipmentRepository.findEventsByShipmentId(
            shipmentId
        );

        return { shipment, events };
    }

    private async findByCreateIdempotencyKey(
        idempotencyKey: string
    ): Promise<{ shipmentId: number; orderId: number } | null> {
        const [rows] = await this.db.query<ShipmentIdempotencyRow[]>(
            `
            SELECT shipment_id, order_id
            FROM shipments
            WHERE idempotency_key = ?
            LIMIT 1
            `,
            [idempotencyKey]
        );

        return rows.length === 0
            ? null
            : {
                shipmentId: rows[0].shipment_id,
                orderId: rows[0].order_id
            };
    }

    private async findShipmentIdByEventIdempotencyKey(
        idempotencyKey: string
    ): Promise<number | null> {
        const [rows] = await this.db.query<IdRow[]>(
            `
            SELECT shipment_id
            FROM shipment_events
            WHERE idempotency_key = ?
            LIMIT 1
            `,
            [idempotencyKey]
        );

        return rows.length === 0
            ? null
            : rows[0].shipment_id;
    }

    private assertOrderCanHaveShipment(
        shippingMethod: ShippingMethod,
        status: OrderStatus
    ): void {
        if (shippingMethod !== ShippingMethod.DELIVERY) {
            throw new HttpError(
                409,
                "In-store pickup order does not use courier shipments."
            );
        }

        if (status === OrderStatus.CANCELLED) {
            throw new HttpError(409, "Cancelled order cannot be shipped.");
        }

        if (status === OrderStatus.DELIVERED) {
            throw new HttpError(409, "Delivered order cannot be shipped again.");
        }

        if (status === OrderStatus.PENDING) {
            throw new HttpError(
                409,
                "Pending order must be confirmed before shipment creation."
            );
        }
    }

    private assertPaymentAllowsShipment(
        paymentMethod: PaymentMethod,
        paymentStatus: PaymentStatus
    ): void {
        if (
            paymentMethod === PaymentMethod.CARD &&
            paymentStatus !== PaymentStatus.PAID
        ) {
            throw new HttpError(
                409,
                "Card order must be fully paid before shipment creation."
            );
        }

        if (
            paymentStatus === PaymentStatus.FAILED ||
            paymentStatus === PaymentStatus.REFUNDED ||
            paymentStatus === PaymentStatus.PARTIALLY_REFUNDED
        ) {
            throw new HttpError(
                409,
                "Order payment state does not allow shipment creation."
            );
        }
    }

    private assertStatusTransition(
        current: ShipmentStatus,
        target: ShipmentStatus
    ): void {
        if (current === target) {
            if (
                current === ShipmentStatus.DELIVERED ||
                current === ShipmentStatus.RETURNED ||
                current === ShipmentStatus.CANCELLED
            ) {
                throw new HttpError(409, "Shipment is already in a terminal state.");
            }

            return;
        }

        const allowed: Record<ShipmentStatus, ShipmentStatus[]> = {
            [ShipmentStatus.LABEL_CREATED]: [
                ShipmentStatus.IN_TRANSIT,
                ShipmentStatus.CANCELLED
            ],
            [ShipmentStatus.IN_TRANSIT]: [
                ShipmentStatus.OUT_FOR_DELIVERY,
                ShipmentStatus.DELIVERED,
                ShipmentStatus.EXCEPTION,
                ShipmentStatus.RETURNED
            ],
            [ShipmentStatus.OUT_FOR_DELIVERY]: [
                ShipmentStatus.DELIVERED,
                ShipmentStatus.EXCEPTION,
                ShipmentStatus.RETURNED
            ],
            [ShipmentStatus.EXCEPTION]: [
                ShipmentStatus.IN_TRANSIT,
                ShipmentStatus.OUT_FOR_DELIVERY,
                ShipmentStatus.RETURNED,
                ShipmentStatus.CANCELLED
            ],
            [ShipmentStatus.DELIVERED]: [],
            [ShipmentStatus.RETURNED]: [],
            [ShipmentStatus.CANCELLED]: []
        };

        if (!allowed[current].includes(target)) {
            throw new HttpError(
                409,
                `Invalid shipment status transition: ${current} -> ${target}.`
            );
        }
    }

    private validateTrackingUrl(value: string | null | undefined): string | null {
        const normalized = this.optionalText(value, "tracking URL", 1000);
        if (!normalized) {
            return null;
        }

        let parsed: URL;

        try {
            parsed = new URL(normalized);
        } catch {
            throw new HttpError(400, "Tracking URL is invalid.");
        }

        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            throw new HttpError(400, "Tracking URL must use HTTP or HTTPS.");
        }

        if (env.NODE_ENV === "production" && parsed.protocol !== "https:") {
            throw new HttpError(400, "Tracking URL must use HTTPS in production.");
        }

        return parsed.toString();
    }

    private parseOccurredAt(value: string | null | undefined): Date {
        if (!value) {
            return new Date();
        }

        const parsed = new Date(value);

        if (Number.isNaN(parsed.getTime())) {
            throw new HttpError(400, "occurredAt must be a valid ISO date-time.");
        }

        if (parsed.getTime() > Date.now() + 10 * 60 * 1000) {
            throw new HttpError(
                400,
                "Shipment event cannot be more than 10 minutes in the future."
            );
        }

        return parsed;
    }

    private requiredText(
        value: unknown,
        field: string,
        maxLength: number
    ): string {
        if (typeof value !== "string") {
            throw new HttpError(400, `${field} is required.`);
        }

        const normalized = value.trim();

        if (!normalized || normalized.length > maxLength) {
            throw new HttpError(400, `Invalid ${field}.`);
        }

        return normalized;
    }

    private optionalText(
        value: unknown,
        field: string,
        maxLength: number
    ): string | null {
        if (value === undefined || value === null || value === "") {
            return null;
        }

        if (typeof value !== "string") {
            throw new HttpError(400, `Invalid ${field}.`);
        }

        const normalized = value.trim();

        if (!normalized) {
            return null;
        }

        if (normalized.length > maxLength) {
            throw new HttpError(400, `${field} is too long.`);
        }

        return normalized;
    }

    private validateIdempotencyKey(value: string): void {
        if (!IDEMPOTENCY_PATTERN.test(value)) {
            throw new HttpError(400, "Invalid Idempotency-Key header.");
        }
    }

    private validatePositiveId(value: number, name: string): void {
        if (!Number.isSafeInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${name}.`);
        }
    }

    private async safeAudit(entry: {
        actorUserId: number;
        action: string;
        entityType: string;
        entityId: string;
        metadata: Record<string, unknown>;
    }): Promise<void> {
        try {
            await this.auditRepository.create(entry);
        } catch (error) {
            console.error("Failed to write shipping audit log", error);
        }
    }
}

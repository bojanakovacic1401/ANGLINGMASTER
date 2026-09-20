import { randomUUID } from "crypto";
import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    InventoryReservationStatus,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../Domain/enums/OrderStatus";
import { Order } from "../Domain/models/Order";
import { OrderItem } from "../Domain/models/OrderItem";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import { IOrderItemRepository } from "../Domain/repositories/IOrderItemRepository";
import { HttpError } from "../Middleware/errorMiddleware";
import { env } from "../config/env";

export type CheckoutItemInput = {
    productId: number;
    quantity: number;
};

export type CheckoutInput = {
    items: CheckoutItemInput[];
    paymentMethod: PaymentMethod;
    shippingMethod: ShippingMethod;

    customerName: string;
    customerEmail: string;
    customerPhone: string;

    addressLine?: string | null;
    city?: string | null;
    postalCode?: string | null;
    countryCode?: string;

    termsAccepted: boolean;
};

export type CreatedOrder = {
    order: Order;
    items: OrderItem[];
};

type ProductRow = RowDataPacket & {
    product_id: number;
    sku: string;
    product_name: string;
    product_price: string;
    stock: number;
    is_active: number | boolean;
};

type ReservationRow = RowDataPacket & {
    product_id: number;
    quantity: number;
};

type OrderStateRow = RowDataPacket & {
    order_id: number;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    status: OrderStatus;
};

type OrderItemStockRow = RowDataPacket & {
    product_id: number;
    quantity: number;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY_PATTERN = /^[A-Z]{2}$/;

export class OrderService {
    private static readonly FREE_SHIPPING_LIMIT_MINOR = 500_000n; // 5000.00 RSD
    private static readonly SHIPPING_PRICE_MINOR = 35_000n; // 350.00 RSD
    private static readonly CARD_RESERVATION_MINUTES = 15;

    public constructor(
        private db: Pool,
        private orderRepository: IOrderRepository,
        private orderItemRepository: IOrderItemRepository
    ) {}

    /**
     * userId must come from verified authentication middleware, never from req.body.
     */
    public async createOrder(
        userId: number,
        input: CheckoutInput
    ): Promise<CreatedOrder> {
        this.validateUserId(userId);
        this.validateCheckout(input);

        const normalizedItems = this.normalizeItems(input.items);
        const customerName = input.customerName.trim();
        const customerEmail = input.customerEmail.trim().toLowerCase();
        const customerPhone = input.customerPhone.trim();
        const countryCode = (input.countryCode ?? "RS").trim().toUpperCase();
        const addressLine = input.addressLine?.trim() || null;
        const city = input.city?.trim() || null;
        const postalCode = input.postalCode?.trim() || null;
        const termsVersion = env.TERMS_VERSION;

        if (input.shippingMethod === ShippingMethod.DELIVERY) {
            if (!addressLine || !city || !postalCode) {
                throw new HttpError(
                    400,
                    "Delivery address, city and postal code are required."
                );
            }
        }

        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [userRows] = await connection.query<RowDataPacket[]>(
                `
                SELECT user_id
                FROM users
                WHERE user_id = ? AND is_active = TRUE
                LIMIT 1
                `,
                [userId]
            );

            if (userRows.length === 0) {
                throw new HttpError(401, "User account is not available.");
            }

            let subtotalMinor = 0n;

            const orderProducts: Array<{
                productId: number;
                sku: string;
                productName: string;
                quantity: number;
                unitPrice: string;
            }> = [];

            // Ordered locking lowers the chance of deadlocks during concurrent checkout.
            for (const item of normalizedItems) {
                const [rows] = await connection.query<ProductRow[]>(
                    `
                    SELECT
                        product_id,
                        sku,
                        product_name,
                        product_price,
                        stock,
                        is_active
                    FROM product
                    WHERE product_id = ?
                    FOR UPDATE
                    `,
                    [item.productId]
                );

                if (rows.length === 0 || !Boolean(rows[0].is_active)) {
                    throw new HttpError(404, `Product ${item.productId} not found.`);
                }

                const product = rows[0];

                if (product.stock < item.quantity) {
                    throw new HttpError(
                        409,
                        `Not enough stock for ${product.product_name}.`
                    );
                }

                const unitMinor = this.decimalToMinor(product.product_price);
                subtotalMinor += unitMinor * BigInt(item.quantity);

                orderProducts.push({
                    productId: product.product_id,
                    sku: product.sku,
                    productName: product.product_name,
                    quantity: item.quantity,
                    unitPrice: this.minorToDecimal(unitMinor)
                });
            }

            const shippingMinor =
                input.shippingMethod === ShippingMethod.IN_STORE
                    ? 0n
                    : subtotalMinor >= OrderService.FREE_SHIPPING_LIMIT_MINOR
                        ? 0n
                        : OrderService.SHIPPING_PRICE_MINOR;

            const totalMinor = subtotalMinor + shippingMinor;

            const subtotal = this.minorToDecimal(subtotalMinor);
            const shippingCost = this.minorToDecimal(shippingMinor);
            const totalAmount = this.minorToDecimal(totalMinor);
            const orderNumber = randomUUID();

            const paymentStatus =
                input.paymentMethod === PaymentMethod.CARD
                    ? PaymentStatus.PENDING
                    : PaymentStatus.UNPAID;

            const orderStatus =
                input.paymentMethod === PaymentMethod.CARD
                    ? OrderStatus.PENDING
                    : OrderStatus.CONFIRMED;

            const [orderResult] = await connection.query<ResultSetHeader>(
                `
                INSERT INTO orders
                (
                    order_number,
                    user_id,
                    customer_name,
                    customer_email,
                    customer_phone,
                    address_line,
                    city,
                    postal_code,
                    country_code,
                    subtotal,
                    shipping_cost,
                    total_amount,
                    currency,
                    status,
                    payment_status,
                    payment_method,
                    shipping_method,
                    terms_version
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RSD', ?, ?, ?, ?, ?)
                `,
                [
                    orderNumber,
                    userId,
                    customerName,
                    customerEmail,
                    customerPhone,
                    input.shippingMethod === ShippingMethod.DELIVERY ? addressLine : null,
                    input.shippingMethod === ShippingMethod.DELIVERY ? city : null,
                    input.shippingMethod === ShippingMethod.DELIVERY ? postalCode : null,
                    countryCode,
                    subtotal,
                    shippingCost,
                    totalAmount,
                    orderStatus,
                    paymentStatus,
                    input.paymentMethod,
                    input.shippingMethod,
                    termsVersion
                ]
            );

            const orderId = orderResult.insertId;
            const createdItems: OrderItem[] = [];

            for (const product of orderProducts) {
                const [itemResult] = await connection.query<ResultSetHeader>(
                    `
                    INSERT INTO order_items
                    (
                        order_id,
                        product_id,
                        sku,
                        product_name,
                        quantity,
                        unit_price
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    `,
                    [
                        orderId,
                        product.productId,
                        product.sku,
                        product.productName,
                        product.quantity,
                        product.unitPrice
                    ]
                );

                const [stockResult] = await connection.query<ResultSetHeader>(
                    `
                    UPDATE product
                    SET stock = stock - ?
                    WHERE product_id = ?
                      AND stock >= ?
                      AND is_active = TRUE
                    `,
                    [
                        product.quantity,
                        product.productId,
                        product.quantity
                    ]
                );

                if (stockResult.affectedRows !== 1) {
                    throw new HttpError(409, "Stock changed during checkout. Try again.");
                }

                if (input.paymentMethod === PaymentMethod.CARD) {
                    await connection.query<ResultSetHeader>(
                        `
                        INSERT INTO inventory_reservations
                        (
                            order_id,
                            product_id,
                            quantity,
                            status,
                            expires_at
                        )
                        VALUES (
                            ?, ?, ?, ?,
                            DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? MINUTE)
                        )
                        `,
                        [
                            orderId,
                            product.productId,
                            product.quantity,
                            InventoryReservationStatus.ACTIVE,
                            OrderService.CARD_RESERVATION_MINUTES
                        ]
                    );
                }

                createdItems.push(
                    new OrderItem(
                        itemResult.insertId,
                        orderId,
                        product.productId,
                        product.sku,
                        product.productName,
                        product.quantity,
                        product.unitPrice
                    )
                );
            }

            await connection.commit();

            const now = new Date();
            const order = new Order(
                orderId,
                orderNumber,
                userId,
                customerName,
                customerEmail,
                customerPhone,
                input.shippingMethod === ShippingMethod.DELIVERY ? addressLine : null,
                input.shippingMethod === ShippingMethod.DELIVERY ? city : null,
                input.shippingMethod === ShippingMethod.DELIVERY ? postalCode : null,
                countryCode,
                subtotal,
                shippingCost,
                totalAmount,
                "RSD",
                orderStatus,
                paymentStatus,
                input.paymentMethod,
                input.shippingMethod,
                termsVersion,
                now,
                now,
                now
            );

            return { order, items: createdItems };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async getOrderForUser(
        orderId: number,
        requesterUserId: number,
        isAdmin = false
    ): Promise<CreatedOrder> {
        this.validateOrderId(orderId);
        this.validateUserId(requesterUserId);

        const order = await this.orderRepository.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (!isAdmin && order.userId !== requesterUserId) {
            throw new HttpError(404, "Order not found.");
        }

        const items = await this.orderItemRepository.findByOrderId(orderId);
        return { order, items };
    }

    public async getMyOrders(
        userId: number,
        page = 1,
        pageSize = 30
    ): Promise<Order[]> {
        this.validateUserId(userId);
        const { limit, offset } = this.pagination(page, pageSize);
        return this.orderRepository.findByUserId(userId, limit, offset);
    }

    public async getAllOrdersForAdmin(
        page = 1,
        pageSize = 50
    ): Promise<Order[]> {
        const { limit, offset } = this.pagination(page, pageSize);
        return this.orderRepository.findAll(limit, offset);
    }

    /**
     * INTERNAL ONLY. Call this only after a payment provider webhook has been
     * cryptographically verified and the paid amount/currency match the order.
     */
    public async markCardPaymentPaid(orderId: number): Promise<void> {
        this.validateOrderId(orderId);
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [orders] = await connection.query<OrderStateRow[]>(
                `
                SELECT order_id, payment_method, payment_status, status
                FROM orders
                WHERE order_id = ?
                FOR UPDATE
                `,
                [orderId]
            );

            if (orders.length === 0) {
                throw new HttpError(404, "Order not found.");
            }

            const order = orders[0];

            if (order.payment_method !== PaymentMethod.CARD) {
                throw new HttpError(409, "Order is not a card payment.");
            }

            if (order.payment_status === PaymentStatus.PAID) {
                await connection.commit();
                return;
            }

            if (order.status === OrderStatus.CANCELLED) {
                throw new HttpError(409, "Cancelled order cannot be marked as paid.");
            }

            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET payment_status = ?, status = ?
                WHERE order_id = ?
                `,
                [PaymentStatus.PAID, OrderStatus.CONFIRMED, orderId]
            );

            await connection.query<ResultSetHeader>(
                `
                UPDATE inventory_reservations
                SET status = ?
                WHERE order_id = ? AND status = ?
                `,
                [
                    InventoryReservationStatus.CONSUMED,
                    orderId,
                    InventoryReservationStatus.ACTIVE
                ]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    /**
     * INTERNAL ONLY. Use after failed/expired card payment.
     * This method is idempotent and returns reserved stock exactly once.
     */
    public async releaseUnpaidCardOrder(orderId: number): Promise<void> {
        this.validateOrderId(orderId);
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [orders] = await connection.query<OrderStateRow[]>(
                `
                SELECT order_id, payment_method, payment_status, status
                FROM orders
                WHERE order_id = ?
                FOR UPDATE
                `,
                [orderId]
            );

            if (orders.length === 0) {
                throw new HttpError(404, "Order not found.");
            }

            const order = orders[0];

            if (order.payment_method !== PaymentMethod.CARD) {
                throw new HttpError(409, "Order is not a card payment.");
            }

            if (order.payment_status === PaymentStatus.PAID) {
                throw new HttpError(409, "Paid order cannot release its stock reservation.");
            }

            const [reservations] = await connection.query<ReservationRow[]>(
                `
                SELECT product_id, quantity
                FROM inventory_reservations
                WHERE order_id = ? AND status = ?
                FOR UPDATE
                `,
                [orderId, InventoryReservationStatus.ACTIVE]
            );

            if (reservations.length === 0) {
                await connection.commit();
                return;
            }

            for (const reservation of reservations) {
                await connection.query<ResultSetHeader>(
                    `
                    UPDATE product
                    SET stock = stock + ?
                    WHERE product_id = ?
                    `,
                    [reservation.quantity, reservation.product_id]
                );
            }

            await connection.query<ResultSetHeader>(
                `
                UPDATE inventory_reservations
                SET status = ?
                WHERE order_id = ? AND status = ?
                `,
                [
                    InventoryReservationStatus.RELEASED,
                    orderId,
                    InventoryReservationStatus.ACTIVE
                ]
            );

            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET payment_status = ?, status = ?
                WHERE order_id = ?
                `,
                [PaymentStatus.FAILED, OrderStatus.CANCELLED, orderId]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async advanceOrderStatus(
        orderId: number,
        targetStatus: OrderStatus
    ): Promise<void> {
        this.validateOrderId(orderId);

        const order = await this.orderRepository.findById(orderId);
        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        const allowed: Partial<Record<OrderStatus, OrderStatus[]>> = {
            [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING],
            [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED],
            [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED]
        };

        if (!(allowed[order.status] ?? []).includes(targetStatus)) {
            throw new HttpError(409, `Invalid order status transition: ${order.status} -> ${targetStatus}.`);
        }

        const updated = await this.orderRepository.updateStatus(orderId, targetStatus);
        if (!updated) {
            throw new HttpError(404, "Order not found.");
        }
    }

    public async markCashPaymentPaid(orderId: number): Promise<void> {
        this.validateOrderId(orderId);

        const order = await this.orderRepository.findById(orderId);
        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        if (order.paymentMethod !== PaymentMethod.CASH) {
            throw new HttpError(409, "Order is not a cash payment.");
        }

        if (order.status === OrderStatus.CANCELLED) {
            throw new HttpError(409, "Cancelled order cannot be marked as paid.");
        }

        if (order.paymentStatus === PaymentStatus.PAID) {
            return;
        }

        const updated = await this.orderRepository.updatePaymentStatus(
            orderId,
            PaymentStatus.PAID
        );

        if (!updated) {
            throw new HttpError(404, "Order not found.");
        }
    }

    /**
     * Admin/business cancellation for orders that have not been fulfilled.
     * Paid card orders must go through the payment provider refund flow first.
     */
    public async cancelOrderByAdmin(orderId: number): Promise<void> {
        this.validateOrderId(orderId);
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [orders] = await connection.query<OrderStateRow[]>(
                `
                SELECT order_id, payment_method, payment_status, status
                FROM orders
                WHERE order_id = ?
                FOR UPDATE
                `,
                [orderId]
            );

            if (orders.length === 0) {
                throw new HttpError(404, "Order not found.");
            }

            const order = orders[0];

            if (order.status === OrderStatus.CANCELLED) {
                await connection.commit();
                return;
            }

            if (order.status === OrderStatus.SHIPPED || order.status === OrderStatus.DELIVERED) {
                throw new HttpError(409, "Shipped or delivered order cannot be cancelled with this operation.");
            }

            if (order.payment_status === PaymentStatus.PAID) {
                throw new HttpError(409, "Paid order must be refunded before it can be cancelled.");
            }

            if (order.payment_method === PaymentMethod.CARD) {
                const [reservations] = await connection.query<ReservationRow[]>(
                    `
                    SELECT product_id, quantity
                    FROM inventory_reservations
                    WHERE order_id = ? AND status = ?
                    FOR UPDATE
                    `,
                    [orderId, InventoryReservationStatus.ACTIVE]
                );

                for (const reservation of reservations) {
                    await connection.query<ResultSetHeader>(
                        `UPDATE product SET stock = stock + ? WHERE product_id = ?`,
                        [reservation.quantity, reservation.product_id]
                    );
                }

                await connection.query<ResultSetHeader>(
                    `
                    UPDATE inventory_reservations
                    SET status = ?
                    WHERE order_id = ? AND status = ?
                    `,
                    [
                        InventoryReservationStatus.RELEASED,
                        orderId,
                        InventoryReservationStatus.ACTIVE
                    ]
                );
            } else {
                const [items] = await connection.query<OrderItemStockRow[]>(
                    `
                    SELECT product_id, quantity
                    FROM order_items
                    WHERE order_id = ?
                    FOR UPDATE
                    `,
                    [orderId]
                );

                for (const item of items) {
                    await connection.query<ResultSetHeader>(
                        `UPDATE product SET stock = stock + ? WHERE product_id = ?`,
                        [item.quantity, item.product_id]
                    );
                }
            }

            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET status = ?,
                    payment_status = CASE
                        WHEN payment_method = 'card' THEN ?
                        ELSE payment_status
                    END
                WHERE order_id = ?
                `,
                [OrderStatus.CANCELLED, PaymentStatus.FAILED, orderId]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    /**
     * Call this from a scheduled worker/cron. It is safe to run repeatedly;
     * releaseUnpaidCardOrder is idempotent for already-released orders.
     */
    public async releaseExpiredCardReservations(limit = 100): Promise<number> {
        if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
            throw new HttpError(400, "Invalid cleanup limit.");
        }

        const [rows] = await this.db.query<(RowDataPacket & { order_id: number })[]>(
            `
            SELECT DISTINCT order_id
            FROM inventory_reservations
            WHERE status = ?
              AND expires_at <= CURRENT_TIMESTAMP
            ORDER BY order_id ASC
            LIMIT ?
            `,
            [InventoryReservationStatus.ACTIVE, limit]
        );

        let released = 0;

        for (const row of rows) {
            try {
                await this.releaseUnpaidCardOrder(row.order_id);
                released += 1;
            } catch (error) {
                // One bad order must not stop cleanup for every other order.
                console.error("Failed to release expired reservation", row.order_id, error);
            }
        }

        return released;
    }

    private validateCheckout(input: CheckoutInput): void {
        if (!Array.isArray(input.items) || input.items.length === 0) {
            throw new HttpError(400, "Order must contain products.");
        }

        if (input.items.length > 100) {
            throw new HttpError(400, "Too many order items.");
        }

        if (!Object.values(PaymentMethod).includes(input.paymentMethod)) {
            throw new HttpError(400, "Invalid payment method.");
        }

        if (!Object.values(ShippingMethod).includes(input.shippingMethod)) {
            throw new HttpError(400, "Invalid shipping method.");
        }

        const customerName = input.customerName?.trim();
        const customerEmail = input.customerEmail?.trim().toLowerCase();
        const customerPhone = input.customerPhone?.trim();
        const countryCode = (input.countryCode ?? "RS").trim().toUpperCase();

        if (!customerName || customerName.length > 120) {
            throw new HttpError(400, "Invalid customer name.");
        }

        if (!customerEmail || !EMAIL_PATTERN.test(customerEmail) || customerEmail.length > 120) {
            throw new HttpError(400, "Invalid customer email.");
        }

        if (!customerPhone || customerPhone.length > 30) {
            throw new HttpError(400, "Invalid customer phone.");
        }

        if (!COUNTRY_PATTERN.test(countryCode)) {
            throw new HttpError(400, "Invalid country code.");
        }

        if (countryCode !== "RS") {
            throw new HttpError(400, "Delivery outside Serbia is not configured.");
        }

        if (!input.termsAccepted) {
            throw new HttpError(400, "Terms of purchase must be accepted.");
        }
    }

    private normalizeItems(items: CheckoutItemInput[]): CheckoutItemInput[] {
        const quantities = new Map<number, number>();

        for (const item of items) {
            if (!Number.isInteger(item.productId) || item.productId <= 0) {
                throw new HttpError(400, "Invalid product id.");
            }

            if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > 1000) {
                throw new HttpError(400, "Invalid quantity.");
            }

            quantities.set(
                item.productId,
                (quantities.get(item.productId) ?? 0) + item.quantity
            );
        }

        return Array.from(quantities.entries())
            .map(([productId, quantity]) => ({ productId, quantity }))
            .sort((a, b) => a.productId - b.productId);
    }

    private decimalToMinor(value: string): bigint {
        if (!/^\d+(\.\d{1,2})?$/.test(value)) {
            throw new Error(`Invalid decimal money value: ${value}`);
        }

        const [whole, fraction = ""] = value.split(".");
        return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
    }

    private minorToDecimal(value: bigint): string {
        const whole = value / 100n;
        const fraction = (value % 100n).toString().padStart(2, "0");
        return `${whole}.${fraction}`;
    }

    private validateUserId(userId: number): void {
        if (!Number.isInteger(userId) || userId <= 0) {
            throw new HttpError(400, "Invalid user id.");
        }
    }

    private validateOrderId(orderId: number): void {
        if (!Number.isInteger(orderId) || orderId <= 0) {
            throw new HttpError(400, "Invalid order id.");
        }
    }

    private pagination(page: number, pageSize: number): { limit: number; offset: number } {
        if (!Number.isInteger(page) || page < 1) {
            throw new HttpError(400, "Invalid page.");
        }

        if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
            throw new HttpError(400, "pageSize must be between 1 and 100.");
        }

        return { limit: pageSize, offset: (page - 1) * pageSize };
    }
}

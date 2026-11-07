import { createHash, randomUUID } from "crypto";
import {
    Pool,
    PoolConnection,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    InventoryReservationReleaseReason,
    InventoryReservationStatus,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../Domain/enums/OrderStatus";
import { OrderRepository } from "../Database/repositories/OrderRepository";
import { OrderItemRepository } from "../Database/repositories/OrderItemRepository";
import { Order } from "../Domain/models/Order";
import { OrderItem } from "../Domain/models/OrderItem";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import { IOrderItemRepository } from "../Domain/repositories/IOrderItemRepository";
import { HttpError } from "../Middleware/errorMiddleware";
import { env } from "../config/env";
import { enqueueFiscalSaleJob } from "./FiscalJobQueue";
import { EmailService } from "./EmailService";
import { calculatePostaCcCodShippingMinor } from "./PostaCcShipping";

import { WholesaleService } from "./WholesaleService";
import { WholesalePack, WholesaleOrderSnapshot, validateWholesalePacks } from "../Domain/wholesale";

export type CheckoutItemInput = {
    pack?: WholesalePack;
    productId: number;
    variantId?: number | null;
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
    discount_percent: number;
    fiscal_tax_label: string | null;
    stock: number;
    shipping_weight_grams: number;
    is_active: number | boolean;
};

type ReservationRow = RowDataPacket & {
    product_id: number;
    variant_id: number | null;
    quantity: number;
    reservation_type: "card_payment" | "cod_confirmation";
    expires_at: Date;
};

type OrderStateRow = RowDataPacket & {
    order_id: number;
    order_number?: string;
    total_amount?: string;
    currency?: string;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    shipping_method?: ShippingMethod;
    status: OrderStatus;
};

type OrderItemStockRow = RowDataPacket & {
    product_id: number;
    variant_id: number | null;
    quantity: number;
};

type ExistingCheckoutRow = RowDataPacket & {
    order_id: number;
    user_id: number | null;
    customer_email: string;
    customer_phone: string;
};

type VariantCheckoutRow = RowDataPacket & {
    variant_id: number;
    product_id: number;
    sku: string;
    aroma: string | null;
    size_label: string | null;
    package_label: string | null;
    price: string;
    stock: number;
    shipping_weight_grams: number;
    is_active: number | boolean;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY_PATTERN = /^[A-Z]{2}$/;

export class OrderService {
    private static readonly LEGACY_CARD_SHIPPING_PRICE_MINOR = 35_000n; // kept for future card re-enable

    public constructor(
        private db: Pool,
        private orderRepository: IOrderRepository,
        private orderItemRepository: IOrderItemRepository,
        private emailService: EmailService,
        private wholesaleService?: WholesaleService
    ) {}

    /**
     * userId is attached only by verified authentication middleware. Guest
     * checkout intentionally stores NULL and never accepts a user id from body.
     */
    public async createOrder(
        userId: number | null,
        input: CheckoutInput,
        checkoutKey: string
    ): Promise<CreatedOrder> {
        if (userId !== null) this.validateUserId(userId);
        this.validateCheckout(input);
        this.validateCheckoutKey(checkoutKey);

        if (input.paymentMethod === PaymentMethod.CARD && !env.CARD_PAYMENTS_ENABLED) {
            throw new HttpError(409, "Card payments are currently unavailable.");
        }

        if (input.paymentMethod === PaymentMethod.CARD && userId === null) {
            throw new HttpError(401, "An account is required for card payments.");
        }

        const customerEmail = input.customerEmail.trim().toLowerCase();
        const customerPhone = input.customerPhone.trim();

        const [existingRows] = await this.db.query<ExistingCheckoutRow[]>(
            `
            SELECT order_id, user_id, customer_email, customer_phone
            FROM orders
            WHERE checkout_key = ?
            LIMIT 1
            `,
            [checkoutKey]
        );

        if (existingRows.length > 0) {
            this.assertCheckoutKeyOwner(existingRows[0], userId, customerEmail, customerPhone);
            return this.getCreatedOrder(existingRows[0].order_id);
        }

        const normalizedItems = this.normalizeItems(input.items);
        const customerName = input.customerName.trim();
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

        // Serialize guest COD admission on the database, across API processes.
        // One per-database lock also covers the email OR phone predicate and
        // MySQL collation equivalence without relying on in-process mutexes.
        const guestLockName = `am:guest-cod:${createHash("sha256").update(env.DB_NAME).digest("hex").slice(0, 32)}`;
        let guestLockAcquired = false;
        let connectionUsable = true;

        try {
            if (userId === null && input.paymentMethod === PaymentMethod.CASH) {
                const [lockRows] = await connection.query<(RowDataPacket & { acquired: number | null })[]>(
                    "SELECT GET_LOCK(?, 5) AS acquired", [guestLockName]
                );
                guestLockAcquired = Number(lockRows[0]?.acquired) === 1;
                if (!guestLockAcquired) {
                    throw new HttpError(429, "Checkout is busy. Retry with the same Idempotency-Key.");
                }
            }
            await connection.beginTransaction();

            if (guestLockAcquired) {
                // A concurrent retry may have committed while this request waited.
                const [retryRows] = await connection.query<ExistingCheckoutRow[]>(
                    `SELECT order_id, user_id, customer_email, customer_phone
                     FROM orders WHERE checkout_key = ? LIMIT 1`, [checkoutKey]
                );
                if (retryRows.length > 0) {
                    this.assertCheckoutKeyOwner(retryRows[0], userId, customerEmail, customerPhone);
                    const existing = await this.getCreatedOrder(retryRows[0].order_id, connection);
                    await connection.commit();
                    return existing;
                }
            }

            if (userId !== null) {
                const [userRows] = await connection.query<RowDataPacket[]>(
                    `
                    SELECT user_id
                    FROM users
                    WHERE user_id = ? AND is_active = TRUE
                    LIMIT 1
                    FOR UPDATE
                    `,
                    [userId]
                );

                if (userRows.length === 0) {
                    throw new HttpError(401, "User account is not available.");
                }
            }

            if (input.paymentMethod === PaymentMethod.CASH) {
                const [countRows] = await connection.query<
                    (RowDataPacket & { total: number })[]
                >(
                    userId !== null
                        ? `SELECT COUNT(*) AS total
                           FROM orders
                           WHERE user_id = ?
                             AND payment_method = 'cash'
                             AND payment_status = 'unpaid'
                             AND status IN ('pending','confirmed','processing','shipped')`
                        : `SELECT COUNT(*) AS total
                           FROM orders
                           WHERE user_id IS NULL
                             AND (customer_email = ? OR customer_phone = ?)
                             AND payment_method = 'cash'
                             AND payment_status = 'unpaid'
                             AND status IN ('pending','confirmed','processing','shipped')`,
                    userId !== null ? [userId] : [customerEmail, customerPhone]
                );

                if (Number(countRows[0]?.total ?? 0) >= env.MAX_ACTIVE_COD_ORDERS) {
                    throw new HttpError(
                        429,
                        "Too many active cash-on-delivery orders. Complete or cancel an existing order first."
                    );
                }
            } else {
                const [countRows] = await connection.query<
                    (RowDataPacket & { total: number })[]
                >(
                    `SELECT COUNT(DISTINCT r.order_id) AS total
                     FROM inventory_reservations r
                     INNER JOIN orders o ON o.order_id = r.order_id
                     WHERE o.user_id = ?
                       AND r.reservation_type = 'card_payment'
                       AND r.status = 'active'`,
                    [userId]
                );

                if (Number(countRows[0]?.total ?? 0) >= env.MAX_ACTIVE_CARD_RESERVATIONS) {
                    throw new HttpError(
                        429,
                        "Too many active card checkout reservations. Finish or wait for an existing checkout to expire."
                    );
                }
            }

            const wholesaleAccount = this.wholesaleService ? await this.wholesaleService.account(userId, connection) : null;
            const wholesaleIds = [...new Set(normalizedItems.map(item => item.productId))].sort((a, b) => a - b);
            if (wholesaleAccount) {
                const [verified] = await connection.query<RowDataPacket[]>("SELECT email_verified_at FROM users WHERE user_id = ?", [userId]);
                if (!verified[0]?.email_verified_at) throw new HttpError(403, "Potvrdite email adresu pre B2B naručivanja.");
                if (input.paymentMethod !== PaymentMethod.CASH) throw new HttpError(400, "B2B porudžbine trenutno koriste plaćanje pri preuzimanju.");
                // Admin rule saves use the same product -> rule lock order.
                for (const productId of wholesaleIds) await connection.query("SELECT product_id FROM product WHERE product_id = ? FOR UPDATE", [productId]);
            }
            const wholesaleRules = wholesaleAccount && this.wholesaleService
                ? await this.wholesaleService.rules(wholesaleIds, connection) : new Map();
            validateWholesalePacks(input.items, wholesaleRules, Boolean(wholesaleAccount));
            let subtotalMinor = 0n;

            const orderProducts: Array<{
                productId: number;
                variantId: number | null;
                sku: string;
                productName: string;
                quantity: number;
                unitPrice: string;
                fiscalTaxLabel: string;
                shippingWeightGrams: number;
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
                        discount_percent,
                        fiscal_tax_label,
                        stock,
                        shipping_weight_grams,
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
                const fiscalTaxLabel = product.fiscal_tax_label?.trim();

                if (!fiscalTaxLabel) {
                    throw new HttpError(409, `Product ${product.product_name} is missing a fiscal tax label.`);
                }

                let selectedSku = product.sku;
                let selectedName = product.product_name;
                let selectedPrice = product.product_price;
                let selectedStock = product.stock;
                let selectedVariantId: number | null = null;

                if (item.variantId) {
                    const [variantRows] = await connection.query<VariantCheckoutRow[]>(
                        `SELECT variant_id, product_id, sku, aroma, size_label, package_label, price, stock, is_active
                         FROM product_variants
                         WHERE variant_id = ? AND product_id = ?
                         LIMIT 1
                         FOR UPDATE`,
                        [item.variantId, item.productId]
                    );
                    if (!variantRows.length || !Boolean(variantRows[0].is_active)) {
                        throw new HttpError(404, `Variant ${item.variantId} is not available for ${product.product_name}.`);
                    }
                    const variant = variantRows[0];
                    selectedVariantId = variant.variant_id;
                    selectedSku = variant.sku;
                    selectedPrice = variant.price;
                    selectedStock = variant.stock;
                    const baseSizePattern = /\b\d+(?:[.,]\d+)?\s*mm\b/i;
                    const sizedName = variant.size_label && baseSizePattern.test(product.product_name)
                        ? product.product_name.replace(baseSizePattern, () => variant.size_label!)
                        : product.product_name;
                    const extraLabel = [variant.aroma, variant.package_label].filter(Boolean).join(" · ");
                    selectedName = extraLabel ? `${sizedName} – ${extraLabel}` : sizedName;
                } else {
                    // No variantId means the shopper intentionally selected the base product.
                    // Base stock/SKU/price remain valid even when additional variants exist.
                }

                if (selectedStock < item.quantity) {
                    throw new HttpError(409, `Not enough stock for ${selectedName}.`);
                }

                const regularUnitMinor = this.decimalToMinor(selectedPrice);
                const rule = wholesaleRules.get(item.productId);
                const unitMinor = wholesaleAccount
                    ? this.decimalToMinor(selectedVariantId ? rule!.variantPrices[String(selectedVariantId)] ?? rule!.unitPrice : rule!.unitPrice)
                    : this.applyDiscountMinor(regularUnitMinor, Number(product.discount_percent ?? 0));
                subtotalMinor += unitMinor * BigInt(item.quantity);

                orderProducts.push({
                    productId: product.product_id,
                    variantId: selectedVariantId,
                    sku: selectedSku,
                    productName: selectedName,
                    quantity: item.quantity,
                    unitPrice: this.minorToDecimal(unitMinor),
                    fiscalTaxLabel,
                    shippingWeightGrams: product.shipping_weight_grams
                });
            }

            const totalWeightGrams = orderProducts.reduce(
                (sum, product) => sum + product.shippingWeightGrams * product.quantity,
                0
            );

            const shippingMinor =
                wholesaleAccount && input.shippingMethod === ShippingMethod.DELIVERY
                    ? this.decimalToMinor(wholesaleAccount.shippingCost)
                    : input.shippingMethod === ShippingMethod.IN_STORE
                    ? 0n
                    : input.paymentMethod === PaymentMethod.CASH
                        ? calculatePostaCcCodShippingMinor(subtotalMinor, totalWeightGrams)
                        : OrderService.LEGACY_CARD_SHIPPING_PRICE_MINOR;

            const totalMinor = subtotalMinor + shippingMinor;

            const subtotal = this.minorToDecimal(subtotalMinor);
            const shippingCost = this.minorToDecimal(shippingMinor);
            const totalAmount = this.minorToDecimal(totalMinor);
            const orderNumber = randomUUID();

            const paymentStatus =
                input.paymentMethod === PaymentMethod.CARD
                    ? PaymentStatus.PENDING
                    : PaymentStatus.UNPAID;

            // Guest contacts are unverified: reserve temporarily until an admin
            // confirms. The existing cleanup worker returns unconfirmed stock.
            const isCashOnDelivery = input.paymentMethod === PaymentMethod.CASH;
            const autoConfirmCash = isCashOnDelivery && userId !== null;
            const orderStatus = autoConfirmCash ? OrderStatus.PROCESSING : OrderStatus.PENDING;
            const codConfirmationExpiresAt = isCashOnDelivery && !autoConfirmCash
                ? new Date(Date.now() + env.COD_CONFIRMATION_MINUTES * 60_000)
                : null;
            const codConfirmedAt = autoConfirmCash ? new Date() : null;

            const [orderResult] = await connection.query<ResultSetHeader>(
                `
                INSERT INTO orders
                (
                    order_number,
                    checkout_key,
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
                    cod_confirmation_expires_at,
                    cod_confirmed_at,
                    terms_version
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RSD', ?, ?, ?, ?, ?, ?, ?)
                `,
                [
                    orderNumber,
                    checkoutKey,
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
                    codConfirmationExpiresAt,
                    codConfirmedAt,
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
                        variant_id,
                        sku,
                        product_name,
                        quantity,
                        unit_price,
                        fiscal_tax_label
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `,
                    [
                        orderId,
                        product.productId,
                        product.variantId,
                        product.sku,
                        product.productName,
                        product.quantity,
                        product.unitPrice,
                        product.fiscalTaxLabel
                    ]
                );

                const stockResult = await this.decrementStock(
                    connection,
                    product.productId,
                    product.variantId,
                    product.quantity
                );
                if (!stockResult) {
                    throw new HttpError(409, "Stock changed during checkout. Try again.");
                }

                const reservationType =
                    input.paymentMethod === PaymentMethod.CARD
                        ? "card_payment"
                        : "cod_confirmation";
                const reservationMinutes =
                    input.paymentMethod === PaymentMethod.CARD
                        ? env.RESERVATION_MINUTES
                        : env.COD_CONFIRMATION_MINUTES;

                const reservationStatus = autoConfirmCash
                    ? InventoryReservationStatus.CONSUMED
                    : InventoryReservationStatus.ACTIVE;

                await connection.query<ResultSetHeader>(
                    `
                    INSERT INTO inventory_reservations
                    (
                        order_id,
                        product_id,
                        variant_id,
                        quantity,
                        reservation_type,
                        status,
                        expires_at,
                        consumed_at
                    )
                    VALUES (
                        ?, ?, ?, ?, ?, ?,
                        DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? MINUTE),
                        ?
                    )
                    `,
                    [
                        orderId,
                        product.productId,
                        product.variantId,
                        product.quantity,
                        reservationType,
                        reservationStatus,
                        reservationMinutes,
                        autoConfirmCash ? new Date() : null
                    ]
                );

                createdItems.push(
                    new OrderItem(
                        itemResult.insertId,
                        orderId,
                        product.productId,
                        product.variantId,
                        product.sku,
                        product.productName,
                        product.quantity,
                        product.unitPrice,
                        product.fiscalTaxLabel
                    )
                );
            }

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
                null,
                null,
                null,
                null,
                null,
                null,
                termsVersion,
                now,
                now,
                now
            );

            if (wholesaleAccount) {
                const groups = new Map<string, WholesaleOrderSnapshot["packs"][number]>();
                for (const line of input.items) {
                    const pack = line.pack!;
                    const group = groups.get(pack.id) ?? { ...pack, productId: line.productId, contents: [] };
                    const product = orderProducts.find(p => p.productId === line.productId && p.variantId === (line.variantId ?? null))!;
                    group.contents.push({ variantId: product.variantId, quantity: line.quantity, sku: product.sku, productName: product.productName, unitPrice: product.unitPrice });
                    groups.set(pack.id, group);
                }
                order.wholesale = { company: wholesaleAccount, packs: [...groups.values()] };
                await connection.query("INSERT INTO b2b_order_details (order_id, snapshot) VALUES (?, ?)", [orderId, JSON.stringify(order.wholesale)]);
            }
            // Outbox rows are created in the SAME transaction as the order.
            // This guarantees that a committed order cannot silently lose its
            // initial customer/admin notification jobs.
            await this.emailService.sendOrderCreated(order, createdItems, connection);
            if (autoConfirmCash) {
                await this.emailService.sendOrderApproved(order, connection);
            }
            await this.emailService.sendAdminOrderCreated(order, createdItems, connection);

            await connection.commit();

            return { order, items: createdItems };
        } catch (error) {
            await connection.rollback();

            if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                const [rows] = await connection.query<ExistingCheckoutRow[]>(
                    `
                    SELECT order_id, user_id, customer_email, customer_phone
                    FROM orders
                    WHERE checkout_key = ?
                    LIMIT 1
                    `,
                    [checkoutKey]
                );

                if (rows.length > 0) {
                    this.assertCheckoutKeyOwner(rows[0], userId, customerEmail, customerPhone);
                    return await this.getCreatedOrder(rows[0].order_id, connection);
                }
            }

            throw error;
        } finally {
            if (guestLockAcquired) {
                try {
                    const [released] = await connection.query<(RowDataPacket & { released: number | null })[]>(
                        "SELECT RELEASE_LOCK(?) AS released", [guestLockName]
                    );
                    connectionUsable = Number(released[0]?.released) === 1;
                } catch {
                    connectionUsable = false;
                }
            }
            // Never put a connection with a possibly retained advisory lock
            // back into the pool. Disconnecting releases its session locks.
            if (connectionUsable) connection.release();
            else connection.destroy();
        }
    }

    private async getCreatedOrder(orderId: number, connection?: PoolConnection): Promise<CreatedOrder> {
        const orders = connection ? new OrderRepository(connection) : this.orderRepository;
        const orderItems = connection ? new OrderItemRepository(connection) : this.orderItemRepository;
        const order = await orders.findById(orderId);

        if (!order) {
            throw new HttpError(404, "Order not found.");
        }

        const items = await orderItems.findByOrderId(orderId);
        return { order, items };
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

    public async getMyOrderSummary(userId: number) {
        this.validateUserId(userId);
        return this.orderRepository.getSummaryByUserId(userId);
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
                SET status = ?,
                    consumed_at = COALESCE(consumed_at, CURRENT_TIMESTAMP),
                    released_at = NULL,
                    release_reason = NULL
                WHERE order_id = ?
                  AND status = ?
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
        await this.releaseCardReservation(
            orderId,
            InventoryReservationStatus.RELEASED,
            InventoryReservationReleaseReason.PAYMENT_FAILED,
            false
        );
    }

    private async expireCardOrderReservation(
        orderId: number
    ): Promise<boolean> {
        const released = await this.releaseCardReservation(
            orderId,
            InventoryReservationStatus.EXPIRED,
            InventoryReservationReleaseReason.PAYMENT_TIMEOUT,
            true
        );

        if (released) {
            const refreshed = await this.orderRepository.findById(orderId);

            if (refreshed) {
                try {
                    await this.emailService.sendPaymentFailed(refreshed);
                } catch (emailError) {
                    console.error(
                        "Failed to queue reservation-expired email",
                        orderId,
                        emailError
                    );
                }
            }
        }

        return released;
    }

    private async expireUnconfirmedCashOrder(orderId: number): Promise<boolean> {
        this.validateOrderId(orderId);
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [orders] = await connection.query<OrderStateRow[]>(
                `SELECT order_id, payment_method, payment_status, status
                 FROM orders
                 WHERE order_id = ?
                 FOR UPDATE`,
                [orderId]
            );

            if (orders.length === 0) {
                await connection.commit();
                return false;
            }

            const order = orders[0];
            if (order.payment_method !== PaymentMethod.CASH || order.status !== OrderStatus.PENDING) {
                await connection.commit();
                return false;
            }

            const [reservations] = await connection.query<
                (ReservationRow & { is_expired: number | boolean })[]
            >(
                `SELECT product_id, variant_id, quantity, reservation_type, expires_at,
                        (expires_at <= CURRENT_TIMESTAMP) AS is_expired
                 FROM inventory_reservations
                 WHERE order_id = ?
                   AND reservation_type = 'cod_confirmation'
                   AND status = 'active'
                 FOR UPDATE`,
                [orderId]
            );

            if (
                reservations.length === 0 ||
                reservations.some((row) => !Boolean(row.is_expired))
            ) {
                await connection.commit();
                return false;
            }

            for (const reservation of reservations) {
                await this.restoreStock(connection, reservation.product_id, reservation.variant_id, reservation.quantity);
            }

            await connection.query<ResultSetHeader>(
                `UPDATE inventory_reservations
                 SET status = ?,
                     released_at = COALESCE(released_at, CURRENT_TIMESTAMP),
                     consumed_at = NULL,
                     release_reason = ?
                 WHERE order_id = ?
                   AND reservation_type = 'cod_confirmation'
                   AND status = ?`,
                [
                    InventoryReservationStatus.EXPIRED,
                    InventoryReservationReleaseReason.COD_CONFIRMATION_TIMEOUT,
                    orderId,
                    InventoryReservationStatus.ACTIVE
                ]
            );

            await connection.query<ResultSetHeader>(
                `UPDATE orders
                 SET status = ?,
                     cancelled_at = COALESCE(cancelled_at, CURRENT_TIMESTAMP)
                 WHERE order_id = ?`,
                [OrderStatus.CANCELLED, orderId]
            );

            await connection.commit();
            return true;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    /**
     * Restores stock for an unpaid card order exactly once.
     *
     * When requireExpired=true, every still-active reservation is rechecked
     * against the database clock while the order and reservation rows are
     * locked. This prevents a cleanup worker from releasing a reservation that
     * was extended or consumed concurrently by the payment flow.
     */
    private async releaseCardReservation(
        orderId: number,
        targetReservationStatus:
            | InventoryReservationStatus.RELEASED
            | InventoryReservationStatus.EXPIRED,
        releaseReason: InventoryReservationReleaseReason,
        requireExpired: boolean
    ): Promise<boolean> {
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
                if (!requireExpired) {
                    throw new HttpError(
                        409,
                        "Paid order cannot release its stock reservation."
                    );
                }

                // Repair a rare race/inconsistent state: payment won before the
                // cleanup transaction, so active reservations belong to a paid
                // order and must be consumed, never returned to stock.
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
                        orderId,
                        InventoryReservationStatus.ACTIVE
                    ]
                );

                await connection.commit();
                return false;
            }

            const [reservations] = await connection.query<
                (ReservationRow & { is_expired: number | boolean })[]
            >(
                `
                SELECT
                    product_id,
                    variant_id,
                    quantity,
                    expires_at,
                    (expires_at <= CURRENT_TIMESTAMP) AS is_expired
                FROM inventory_reservations
                WHERE order_id = ?
                  AND reservation_type = 'card_payment'
                  AND status = ?
                FOR UPDATE
                `,
                [orderId, InventoryReservationStatus.ACTIVE]
            );

            if (reservations.length === 0) {
                await connection.commit();
                return false;
            }

            if (
                requireExpired &&
                reservations.some(
                    (reservation) => !Boolean(reservation.is_expired)
                )
            ) {
                await connection.commit();
                return false;
            }

            for (const reservation of reservations) {
                await this.restoreStock(connection, reservation.product_id, reservation.variant_id, reservation.quantity);
            }

            await connection.query<ResultSetHeader>(
                `
                UPDATE inventory_reservations
                SET status = ?,
                    released_at = COALESCE(released_at, CURRENT_TIMESTAMP),
                    consumed_at = NULL,
                    release_reason = ?
                WHERE order_id = ?
                  AND status = ?
                `,
                [
                    targetReservationStatus,
                    releaseReason,
                    orderId,
                    InventoryReservationStatus.ACTIVE
                ]
            );

            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET payment_status = CASE
                        WHEN payment_status IN ('refunded', 'partially_refunded')
                            THEN payment_status
                        ELSE ?
                    END,
                    status = ?
                WHERE order_id = ?
                `,
                [
                    PaymentStatus.FAILED,
                    OrderStatus.CANCELLED,
                    orderId
                ]
            );

            await connection.commit();
            return true;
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
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            // Match cancellation's lock order: the order row comes first.
            // Validation and mutation must observe the same locked state.
            const [rows] = await connection.query<RowDataPacket[]>(
                "SELECT order_id FROM orders WHERE order_id = ? FOR UPDATE", [orderId]
            );
            if (rows.length === 0) throw new HttpError(404, "Order not found.");
            const orders = new OrderRepository(connection);
            const order = await orders.findById(orderId);
            if (!order) throw new HttpError(404, "Order not found.");

            const allowed: Partial<Record<OrderStatus, OrderStatus[]>> = {
                [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING],
                [OrderStatus.PROCESSING]: order.shippingMethod === ShippingMethod.IN_STORE
                    ? [OrderStatus.DELIVERED] : []
            };
            if (order.shippingMethod === ShippingMethod.DELIVERY &&
                [OrderStatus.SHIPPED, OrderStatus.DELIVERED].includes(targetStatus)) {
                throw new HttpError(409, "Courier delivery status is managed through the shipping endpoints.");
            }
            if (!(allowed[order.status] ?? []).includes(targetStatus)) {
                throw new HttpError(409, `Invalid order status transition: ${order.status} -> ${targetStatus}.`);
            }
            await orders.updateStatus(orderId, targetStatus);
            const refreshed = await orders.findById(orderId);
            if (refreshed) await this.emailService.sendOrderStatus(refreshed, connection);
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async confirmCashOnDeliveryOrder(
        orderId: number,
        adminUserId: number
    ): Promise<void> {
        this.validateOrderId(orderId);
        this.validateUserId(adminUserId);
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [rows] = await connection.query<OrderStateRow[]>(
                `SELECT order_id, payment_method, payment_status, status
                 FROM orders
                 WHERE order_id = ?
                 FOR UPDATE`,
                [orderId]
            );

            if (rows.length === 0) {
                throw new HttpError(404, "Order not found.");
            }

            const order = rows[0];

            if (order.payment_method !== PaymentMethod.CASH) {
                throw new HttpError(409, "Order is not a cash-on-delivery order.");
            }

            if (order.status === OrderStatus.CANCELLED) {
                throw new HttpError(409, "Cancelled order cannot be confirmed.");
            }

            if (order.status !== OrderStatus.PENDING) {
                await connection.commit();
                return;
            }

            const [reservations] = await connection.query<
                (ReservationRow & { is_expired: number | boolean })[]
            >(
                `SELECT product_id, variant_id, quantity, reservation_type, expires_at,
                        (expires_at <= CURRENT_TIMESTAMP) AS is_expired
                 FROM inventory_reservations
                 WHERE order_id = ?
                   AND reservation_type = 'cod_confirmation'
                   AND status = 'active'
                 FOR UPDATE`,
                [orderId]
            );

            if (reservations.length === 0 || reservations.some((row) => Boolean(row.is_expired))) {
                throw new HttpError(409, "COD confirmation window has expired.");
            }

            await connection.query<ResultSetHeader>(
                `UPDATE inventory_reservations
                 SET status = ?,
                     consumed_at = COALESCE(consumed_at, CURRENT_TIMESTAMP),
                     released_at = NULL,
                     release_reason = NULL
                 WHERE order_id = ?
                   AND reservation_type = 'cod_confirmation'
                   AND status = ?`,
                [
                    InventoryReservationStatus.CONSUMED,
                    orderId,
                    InventoryReservationStatus.ACTIVE
                ]
            );

            await connection.query<ResultSetHeader>(
                `UPDATE orders
                 SET status = ?,
                     cod_confirmed_at = COALESCE(cod_confirmed_at, CURRENT_TIMESTAMP),
                     cod_confirmed_by = COALESCE(cod_confirmed_by, ?)
                 WHERE order_id = ?`,
                [OrderStatus.PROCESSING, adminUserId, orderId]
            );

            const approved = await new OrderRepository(connection).findById(orderId);
            if (approved) await this.emailService.sendOrderApproved(approved, connection);

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

    }

    public async markCashPaymentPaid(orderId: number): Promise<void> {
        this.validateOrderId(orderId);

        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [rows] = await connection.query<OrderStateRow[]>(
                `
                SELECT order_id, order_number, total_amount, currency, payment_method, payment_status, shipping_method, status
                FROM orders
                WHERE order_id = ?
                FOR UPDATE
                `,
                [orderId]
            );

            if (rows.length === 0) {
                throw new HttpError(404, "Order not found.");
            }

            const order = rows[0];

            if (order.payment_method !== PaymentMethod.CASH) {
                throw new HttpError(409, "Order is not a cash payment.");
            }

            if (order.status === OrderStatus.CANCELLED) {
                throw new HttpError(
                    409,
                    "Cancelled order cannot be marked as paid."
                );
            }

            if (order.status === OrderStatus.PENDING) {
                throw new HttpError(
                    409,
                    "Cash-on-delivery order must be confirmed before it can be marked as paid."
                );
            }

            if (
                order.shipping_method === ShippingMethod.DELIVERY &&
                order.status !== OrderStatus.DELIVERED
            ) {
                throw new HttpError(
                    409,
                    "Delivery COD can be marked as paid only after the parcel is confirmed delivered."
                );
            }

            if (
                order.payment_status === PaymentStatus.PARTIALLY_REFUNDED ||
                order.payment_status === PaymentStatus.REFUNDED
            ) {
                throw new HttpError(
                    409,
                    "A refunded COD payment cannot be marked as paid again."
                );
            }

            if (order.payment_status === PaymentStatus.FAILED) {
                throw new HttpError(
                    409,
                    "A failed payment state cannot be marked as paid through the COD collection action."
                );
            }

            if (order.payment_status !== PaymentStatus.PAID) {
                await connection.query<ResultSetHeader>(
                    `
                    UPDATE orders
                    SET payment_status = ?
                    WHERE order_id = ?
                    `,
                    [PaymentStatus.PAID, orderId]
                );
            }

            // Persist COD collection as a real payment ledger entry. This keeps
            // refunds/reconciliation consistent with card payments while the card
            // checkout remains disabled on the frontend. The idempotency key makes
            // repeated admin confirmations safe.
            const cashPaymentKey = `cash-order-${orderId}`;
            await connection.query<ResultSetHeader>(
                `
                INSERT INTO payments
                (
                    order_id, provider, provider_order_reference, idempotency_key,
                    amount, currency, status, paid_at
                )
                VALUES (?, 'cash', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON DUPLICATE KEY UPDATE
                    status = CASE
                        WHEN status IN ('partially_refunded', 'refunded') THEN status
                        ELSE VALUES(status)
                    END,
                    paid_at = COALESCE(paid_at, VALUES(paid_at)),
                    failure_reason = NULL
                `,
                [
                    orderId,
                    order.order_number ?? String(orderId),
                    cashPaymentKey,
                    order.total_amount ?? "0.00",
                    order.currency ?? "RSD",
                    PaymentStatus.PAID
                ]
            );

            // Delivery COD is normally queued when its configured shipping
            // fiscal trigger is reached. Keeping this call makes store pickup and
            // older records safe; the fiscal queue is idempotent per order.
            await enqueueFiscalSaleJob(connection, orderId);

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        const refreshed = await this.orderRepository.findById(orderId);

        if (refreshed) {
            try {
                await this.emailService.sendPaymentPaid(refreshed);
            } catch (emailError) {
                console.error(
                    "Failed to queue cash-payment confirmation email",
                    orderId,
                    emailError
                );
            }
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

            const [currentShipments] = await connection.query<RowDataPacket[]>(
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

            if (currentShipments.length > 0) {
                throw new HttpError(
                    409,
                    "Cancel the current shipment before cancelling the order."
                );
            }

            if (
                order.payment_status === PaymentStatus.PAID ||
                order.payment_status === PaymentStatus.PARTIALLY_REFUNDED
            ) {
                throw new HttpError(
                    409,
                    "Order must be fully refunded before it can be cancelled."
                );
            }

            if (order.payment_method === PaymentMethod.CARD) {
                if (order.payment_status === PaymentStatus.REFUNDED) {
                    const [items] = await connection.query<OrderItemStockRow[]>(
                        `
                        SELECT product_id, variant_id, quantity
                        FROM order_items
                        WHERE order_id = ?
                        FOR UPDATE
                        `,
                        [orderId]
                    );

                    for (const item of items) {
                        await this.restoreStock(connection, item.product_id, item.variant_id, item.quantity);
                    }
                } else {
                    const [reservations] = await connection.query<ReservationRow[]>(
                        `
                        SELECT product_id, variant_id, quantity, expires_at
                        FROM inventory_reservations
                        WHERE order_id = ? AND status = ?
                        FOR UPDATE
                        `,
                        [orderId, InventoryReservationStatus.ACTIVE]
                    );

                    for (const reservation of reservations) {
                        await this.restoreStock(connection, reservation.product_id, reservation.variant_id, reservation.quantity);
                    }

                    await connection.query<ResultSetHeader>(
                        `
                        UPDATE inventory_reservations
                        SET status = ?,
                            released_at = COALESCE(released_at, CURRENT_TIMESTAMP),
                            consumed_at = NULL,
                            release_reason = ?
                        WHERE order_id = ?
                          AND status = ?
                        `,
                        [
                            InventoryReservationStatus.RELEASED,
                            InventoryReservationReleaseReason.ADMIN_CANCELLED,
                            orderId,
                            InventoryReservationStatus.ACTIVE
                        ]
                    );
                }
            } else {
                const [reservations] = await connection.query<ReservationRow[]>(
                    `SELECT product_id, variant_id, quantity, reservation_type, expires_at
                     FROM inventory_reservations
                     WHERE order_id = ?
                       AND reservation_type = 'cod_confirmation'
                       AND status IN ('active','consumed')
                     FOR UPDATE`,
                    [orderId]
                );

                for (const reservation of reservations) {
                    await this.restoreStock(connection, reservation.product_id, reservation.variant_id, reservation.quantity);
                }

                if (reservations.length > 0) {
                    await connection.query<ResultSetHeader>(
                        `UPDATE inventory_reservations
                         SET status = ?,
                             released_at = COALESCE(released_at, CURRENT_TIMESTAMP),
                             release_reason = ?
                         WHERE order_id = ?
                           AND reservation_type = 'cod_confirmation'
                           AND status IN ('active','consumed')`,
                        [
                            InventoryReservationStatus.RELEASED,
                            InventoryReservationReleaseReason.ADMIN_CANCELLED,
                            orderId
                        ]
                    );
                }
            }

            const cancelledPaymentStatus =
                order.payment_method === PaymentMethod.CARD &&
                order.payment_status !== PaymentStatus.REFUNDED
                    ? PaymentStatus.FAILED
                    : order.payment_status;

            await connection.query<ResultSetHeader>(
                `
                UPDATE orders
                SET status = ?,
                    payment_status = ?,
                    cancelled_at = COALESCE(cancelled_at, CURRENT_TIMESTAMP)
                WHERE order_id = ?
                `,
                [OrderStatus.CANCELLED, cancelledPaymentStatus, orderId]
            );

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        const refreshed = await this.orderRepository.findById(orderId);

        if (refreshed) {
            try {
                await this.emailService.sendOrderStatus(refreshed);
            } catch (emailError) {
                console.error(
                    "Failed to queue cancellation email",
                    orderId,
                    emailError
                );
            }
        }
    }

    /**
     * Call this from a scheduled worker/cron. It is safe to run repeatedly;
     * releaseUnpaidCardOrder is idempotent for already-released orders.
     */
    public async releaseExpiredReservations(
        limit = env.RESERVATION_CLEANUP_BATCH_SIZE
    ): Promise<number> {
        if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
            throw new HttpError(400, "Invalid cleanup limit.");
        }

        const lockConnection = await this.db.getConnection();
        const advisoryLockName = "anglingmaster:reservation-cleanup";
        let acquired = false;

        try {
            const [lockRows] = await lockConnection.query<
                (RowDataPacket & { acquired: number | null })[]
            >(
                `SELECT GET_LOCK(?, 0) AS acquired`,
                [advisoryLockName]
            );

            acquired = Number(lockRows[0]?.acquired ?? 0) === 1;

            if (!acquired) {
                return 0;
            }

            const [rows] = await lockConnection.query<
                (RowDataPacket & { order_id: number })[]
            >(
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
                    const [orderRows] = await lockConnection.query<
                        (RowDataPacket & { payment_method: PaymentMethod })[]
                    >(
                        `SELECT payment_method FROM orders WHERE order_id = ? LIMIT 1`,
                        [row.order_id]
                    );

                    const didRelease = orderRows[0]?.payment_method === PaymentMethod.CASH
                        ? await this.expireUnconfirmedCashOrder(row.order_id)
                        : await this.expireCardOrderReservation(row.order_id);

                    if (didRelease) {
                        released += 1;

                        if (orderRows[0]?.payment_method === PaymentMethod.CASH) {
                            const refreshed = await this.orderRepository.findById(row.order_id);

                            if (refreshed) {
                                try {
                                    await this.emailService.sendOrderStatus(refreshed);
                                } catch (emailError) {
                                    console.error(
                                        "Failed to queue expired COD order email",
                                        row.order_id,
                                        emailError
                                    );
                                }
                            }
                        }
                    }
                } catch (error) {
                    // One bad order must not stop cleanup for every other order.
                    console.error(
                        "Failed to release expired reservation",
                        row.order_id,
                        error
                    );
                }
            }

            return released;
        } finally {
            if (acquired) {
                try {
                    await lockConnection.query(
                        `SELECT RELEASE_LOCK(?)`,
                        [advisoryLockName]
                    );
                } catch (error) {
                    console.error(
                        "Failed to release reservation cleanup advisory lock",
                        error
                    );
                }
            }

            lockConnection.release();
        }
    }

    private assertCheckoutKeyOwner(
        existing: ExistingCheckoutRow,
        userId: number | null,
        customerEmail: string,
        customerPhone: string
    ): void {
        const belongsToRequester = userId !== null
            ? existing.user_id === userId
            : existing.user_id === null &&
              existing.customer_email.trim().toLowerCase() === customerEmail &&
              existing.customer_phone.trim() === customerPhone;

        if (!belongsToRequester) {
            // Do not disclose details of the order that already owns this key.
            throw new HttpError(409, "Checkout key has already been used.");
        }
    }

    private validateCheckoutKey(checkoutKey: string): void {
        if (
            typeof checkoutKey !== "string" ||
            !/^[A-Za-z0-9._:-]{16,100}$/.test(checkoutKey)
        ) {
            throw new HttpError(
                400,
                "A valid Idempotency-Key header is required for checkout."
            );
        }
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
        const quantities = new Map<string, { productId: number; variantId: number | null; quantity: number }>();

        for (const item of items) {
            if (!Number.isInteger(item.productId) || item.productId <= 0) {
                throw new HttpError(400, "Invalid product id.");
            }
            const variantId = item.variantId == null ? null : Number(item.variantId);
            if (variantId !== null && (!Number.isInteger(variantId) || variantId <= 0)) {
                throw new HttpError(400, "Invalid variant id.");
            }
            if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > 1000) {
                throw new HttpError(400, "Invalid quantity.");
            }
            const key = `${item.productId}:${variantId ?? "base"}`;
            const current = quantities.get(key);
            const combinedQuantity = (current?.quantity ?? 0) + item.quantity;
            if (combinedQuantity > 1000) {
                throw new HttpError(400, "Total quantity for one product variant cannot exceed 1000.");
            }
            quantities.set(key, { productId: item.productId, variantId, quantity: combinedQuantity });
        }

        return Array.from(quantities.values()).sort((a, b) =>
            a.productId - b.productId || (a.variantId ?? 0) - (b.variantId ?? 0)
        );
    }

    private async decrementStock(
        connection: PoolConnection,
        productId: number,
        variantId: number | null,
        quantity: number
    ): Promise<boolean> {
        if (variantId) {
            const [result] = await connection.query<ResultSetHeader>(
                `UPDATE product_variants
                 SET stock = stock - ?
                 WHERE variant_id = ? AND product_id = ? AND stock >= ? AND is_active = TRUE`,
                [quantity, variantId, productId, quantity]
            );
            return result.affectedRows === 1;
        }
        const [result] = await connection.query<ResultSetHeader>(
            `UPDATE product SET stock = stock - ? WHERE product_id = ? AND stock >= ? AND is_active = TRUE`,
            [quantity, productId, quantity]
        );
        return result.affectedRows === 1;
    }

    private async restoreStock(
        connection: PoolConnection,
        productId: number,
        variantId: number | null,
        quantity: number
    ): Promise<void> {
        if (variantId) {
            await connection.query<ResultSetHeader>(
                `UPDATE product_variants SET stock = stock + ? WHERE variant_id = ? AND product_id = ?`,
                [quantity, variantId, productId]
            );
            return;
        }
        await connection.query<ResultSetHeader>(
            `UPDATE product SET stock = stock + ? WHERE product_id = ?`,
            [quantity, productId]
        );
    }

    private applyDiscountMinor(value: bigint, discountPercent: number): bigint {
        if (!Number.isInteger(discountPercent) || discountPercent <= 0) return value;
        if (discountPercent >= 100) return 0n;
        return (value * BigInt(100 - discountPercent) + 50n) / 100n;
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

import { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
    CreateOrderRecordInput,
    IOrderRepository,
    UserOrderSummary
} from "../../Domain/repositories/IOrderRepository";
import { Order } from "../../Domain/models/Order";
import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../../Domain/enums/OrderStatus";

type OrderRow = RowDataPacket & {
    wholesale_snapshot: unknown;
    order_id: number;
    order_number: string;
    user_id: number | null;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    address_line: string | null;
    city: string | null;
    postal_code: string | null;
    country_code: string;
    subtotal: string;
    shipping_cost: string;
    total_amount: string;
    currency: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    payment_method: PaymentMethod;
    shipping_method: ShippingMethod;
    carrier: string | null;
    tracking_number: string | null;
    tracking_url: string | null;
    shipped_at: Date | null;
    delivered_at: Date | null;
    cancelled_at: Date | null;
    terms_version: string;
    terms_accepted_at: Date;
    created_at: Date;
    updated_at: Date;
};

export class OrderRepository implements IOrderRepository {
    public constructor(private db: Pool | PoolConnection) {}

    public async create(order: CreateOrderRecordInput): Promise<Order> {
        const [result] = await this.db.query<ResultSetHeader>(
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
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                order.orderNumber,
                order.userId,
                order.customerName,
                order.customerEmail,
                order.customerPhone,
                order.addressLine,
                order.city,
                order.postalCode,
                order.countryCode,
                order.subtotal,
                order.shippingCost,
                order.totalAmount,
                order.currency,
                order.status,
                order.paymentStatus,
                order.paymentMethod,
                order.shippingMethod,
                order.termsVersion
            ]
        );

        return new Order(
            result.insertId,
            order.orderNumber,
            order.userId,
            order.customerName,
            order.customerEmail,
            order.customerPhone,
            order.addressLine,
            order.city,
            order.postalCode,
            order.countryCode,
            order.subtotal,
            order.shippingCost,
            order.totalAmount,
            order.currency,
            order.status,
            order.paymentStatus,
            order.paymentMethod,
            order.shippingMethod,
            null,
            null,
            null,
            null,
            null,
            null,
            order.termsVersion,
            new Date(),
            new Date(),
            new Date()
        );
    }

    public async findById(id: number): Promise<Order | null> {
        const [rows] = await this.db.query<OrderRow[]>(
            `${this.baseSelect()}
             WHERE order_id = ?
             LIMIT 1`,
            [id]
        );

        return rows.length === 0 ? null : this.mapRowToOrder(rows[0]);
    }

    public async findByUserId(
        userId: number,
        limit = 50,
        offset = 0
    ): Promise<Order[]> {
        const [rows] = await this.db.query<OrderRow[]>(
            `${this.baseSelect()}
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?`,
            [userId, limit, offset]
        );

        return rows.map((row) => this.mapRowToOrder(row));
    }

    public async getSummaryByUserId(userId: number): Promise<UserOrderSummary> {
        const [rows] = await this.db.query<RowDataPacket[]>(
            `SELECT COUNT(*) AS total,
                    COALESCE(SUM(status IN ('pending', 'confirmed', 'processing', 'shipped')), 0) AS active,
                    COALESCE(SUM(status = 'delivered'), 0) AS delivered
             FROM orders WHERE user_id = ?`,
            [userId]
        );
        return {
            total: Number(rows[0]?.total ?? 0),
            active: Number(rows[0]?.active ?? 0),
            delivered: Number(rows[0]?.delivered ?? 0)
        };
    }

    public async findAll(limit = 50, offset = 0): Promise<Order[]> {
        const [rows] = await this.db.query<OrderRow[]>(
            `${this.baseSelect()}
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?`,
            [limit, offset]
        );

        return rows.map((row) => this.mapRowToOrder(row));
    }

    public async updateStatus(
        id: number,
        status: OrderStatus
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE orders
            SET
                status = ?,
                shipped_at = CASE
                    WHEN ? = 'shipped' THEN COALESCE(shipped_at, CURRENT_TIMESTAMP)
                    ELSE shipped_at
                END,
                delivered_at = CASE
                    WHEN ? = 'delivered' THEN COALESCE(delivered_at, CURRENT_TIMESTAMP)
                    ELSE delivered_at
                END,
                cancelled_at = CASE
                    WHEN ? = 'cancelled' THEN COALESCE(cancelled_at, CURRENT_TIMESTAMP)
                    ELSE cancelled_at
                END
            WHERE order_id = ?
            `,
            [status, status, status, status, id]
        );

        return result.affectedRows > 0;
    }

    public async updatePaymentStatus(
        id: number,
        status: PaymentStatus
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE orders SET payment_status = ? WHERE order_id = ?`,
            [status, id]
        );

        return result.affectedRows > 0;
    }

    private baseSelect(): string {
        return `
            SELECT
                order_id,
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
                carrier,
                tracking_number,
                tracking_url,
                shipped_at,
                delivered_at,
                cancelled_at,
                terms_version,
                terms_accepted_at,
                created_at,
                updated_at
                , (SELECT snapshot FROM b2b_order_details b WHERE b.order_id = orders.order_id) AS wholesale_snapshot
            FROM orders
        `;
    }

    private mapRowToOrder(row: OrderRow): Order {
        const order = new Order(
            row.order_id,
            row.order_number,
            row.user_id,
            row.customer_name,
            row.customer_email,
            row.customer_phone,
            row.address_line,
            row.city,
            row.postal_code,
            row.country_code,
            row.subtotal,
            row.shipping_cost,
            row.total_amount,
            row.currency,
            row.status,
            row.payment_status,
            row.payment_method,
            row.shipping_method,
            row.carrier,
            row.tracking_number,
            row.tracking_url,
            row.shipped_at,
            row.delivered_at,
            row.cancelled_at,
            row.terms_version,
            row.terms_accepted_at,
            row.created_at,
            row.updated_at
        );
        order.wholesale = typeof row.wholesale_snapshot === "string" ? JSON.parse(row.wholesale_snapshot) : row.wholesale_snapshot as Order["wholesale"] ?? null;
        return order;
    }
}

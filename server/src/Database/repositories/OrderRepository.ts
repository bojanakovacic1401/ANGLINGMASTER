import { Pool } from "mysql2/promise";
import { CreateOrderInput, IOrderRepository} from "../../Domain/repositories/IOrderRepository";
import { Order } from "../../Domain/models/Order";
import { OrderStatus, PaymentStatus } from "../../Domain/enums/OrderStatus";


export class OrderRepository implements IOrderRepository {
    public constructor(private db: Pool) {}

    public async create(order: CreateOrderInput): Promise<Order> {
        const [result]: any = await this.db.query(
            `
            INSERT INTO orders
            (
                user_id, subtotal, shipping_cost, total_amount, status, payment_status, payment_method, shipping_method
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                order.userId,
                order.subtotal,
                order.shippingCost,
                order.totalAmount,
                order.status ?? OrderStatus.PENDING,
                order.paymentStatus ?? PaymentStatus.UNPAID,
                order.paymentMethod,
                order.shippingMethod
            ]
        );

        return new Order(
            result.insertId,
            order.userId,
            order.subtotal,
            order.shippingCost,
            order.totalAmount,
            order.status ?? OrderStatus.PENDING,
            order.paymentStatus ?? PaymentStatus.UNPAID,
            order.paymentMethod,
            order.shippingMethod
        );
    }

    public async findById(id: number): Promise<Order | null> {
        const [rows]: any = await this.db.query(
            `
            SELECT order_id, user_id, subtotal, shipping_cost, total_amount, status, payment_status, payment_method, shipping_method, created_at
            FROM orders
            WHERE order_id = ?
            LIMIT 1
            `,
            [id]
        );

        if (rows.length === 0) {
            return null;
        }
        return this.mapRowToOrder(rows[0]);
    }


    public async findByUserId(userId: number): Promise<Order[]> {
        const [rows]: any = await this.db.query(
            `
            SELEC Torder_id, user_id, subtotal, shipping_cost, total_amount, status, payment_status, payment_method, shipping_method, created_at
            FROM orders
            WHERE user_id = ?
            ORDER BY created_at DESC
            `,
            [userId]
        );

        return rows.map(
            (row: any) => this.mapRowToOrder(row)
        );
    }


    public async findAll(): Promise<Order[]> {
        const [rows]: any = await this.db.query(
            `
            SELECT order_id, user_id, subtotal, shipping_cost, total_amount, status, payment_status, payment_method, shipping_method, created_at
            FROM orders
            ORDER BY created_at DESC
            `
        );

        return rows.map(
            (row: any) => this.mapRowToOrder(row)
        );
    }


    public async updateStatus(id: number, status: OrderStatus): Promise<boolean> {
        const [result]: any = await this.db.query(
            `
            UPDATE orders
            SET status = ?
            WHERE order_id = ?
            `,
            [status, id]
        );

        return result.affectedRows > 0;
    }


    public async updatePaymentStatus(id: number, status: PaymentStatus): Promise<boolean> {
        const [result]: any = await this.db.query(
            `
            UPDATE orders
            SET payment_status = ?
            WHERE order_id = ?
            `,
            [status, id]
        );

        return result.affectedRows > 0;
    }


    private mapRowToOrder(row: any): Order {
        return new Order(
            row.order_id,
            row.user_id,
            Number(row.subtotal),
            Number(row.shipping_cost),
            Number(row.total_amount),
            row.status,
            row.payment_status,
            row.payment_method,
            row.shipping_method,
            row.created_at
        );
    }
}
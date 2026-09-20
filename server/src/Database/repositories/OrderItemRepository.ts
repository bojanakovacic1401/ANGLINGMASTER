import { Pool } from "mysql2/promise";
import { CreateOrderItemInput,IOrderItemRepository} from "../../Domain/repositories/IOrderItemRepository";
import { OrderItem } from "../../Domain/models/OrderItem";

export class OrderItemRepository implements IOrderItemRepository {
    public constructor(private db: Pool) {}


    public async create(item: CreateOrderItemInput): Promise<OrderItem> {
        const [result]: any = await this.db.query(
            `
            INSERT INTO order_items
            (order_id, product_id, quantity, unit_price)
            VALUES (?, ?, ?, ?)
            `,
            [
                item.orderId,
                item.productId,
                item.quantity,
                item.unitPrice
            ]
        );

        return new OrderItem(
            result.insertId,
            item.orderId,
            item.productId,
            item.quantity,
            item.unitPrice
        );
    }

    public async findByOrderId(orderId: number): Promise<OrderItem[]> {
        const [rows]: any = await this.db.query(
            `
            SELECT order_item_id, order_id, product_id, quantity, unit_price
            FROM order_items
            WHERE order_id = ?
            `,
            [orderId]
        );

        return rows.map(
            (row: any) => this.mapRowToOrderItem(row)
        );
    }


    private mapRowToOrderItem(row: any): OrderItem {
        return new OrderItem(
            row.order_item_id,
            row.order_id,
            row.product_id,
            row.quantity,
            Number(row.unit_price)
        );
    }
}
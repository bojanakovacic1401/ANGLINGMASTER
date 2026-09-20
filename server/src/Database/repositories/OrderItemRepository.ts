import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
    CreateOrderItemInput,
    IOrderItemRepository
} from "../../Domain/repositories/IOrderItemRepository";
import { OrderItem } from "../../Domain/models/OrderItem";

type OrderItemRow = RowDataPacket & {
    order_item_id: number;
    order_id: number;
    product_id: number;
    sku: string;
    product_name: string;
    quantity: number;
    unit_price: string;
    fiscal_tax_label: string;
};

export class OrderItemRepository implements IOrderItemRepository {
    public constructor(private db: Pool) {}

    public async create(item: CreateOrderItemInput): Promise<OrderItem> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            INSERT INTO order_items
                (
                    order_id,
                    product_id,
                    sku,
                    product_name,
                    quantity,
                    unit_price,
                    fiscal_tax_label
                )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            `,
            [
                item.orderId,
                item.productId,
                item.sku,
                item.productName,
                item.quantity,
                item.unitPrice,
                item.fiscalTaxLabel
            ]
        );

        return new OrderItem(
            result.insertId,
            item.orderId,
            item.productId,
            item.sku,
            item.productName,
            item.quantity,
            item.unitPrice,
            item.fiscalTaxLabel
        );
    }

    public async findByOrderId(orderId: number): Promise<OrderItem[]> {
        const [rows] = await this.db.query<OrderItemRow[]>(
            `
            SELECT
                order_item_id,
                order_id,
                product_id,
                sku,
                product_name,
                quantity,
                unit_price,
                fiscal_tax_label
            FROM order_items
            WHERE order_id = ?
            ORDER BY order_item_id ASC
            `,
            [orderId]
        );

        return rows.map((row) => this.mapRowToOrderItem(row));
    }

    private mapRowToOrderItem(row: OrderItemRow): OrderItem {
        return new OrderItem(
            row.order_item_id,
            row.order_id,
            row.product_id,
            row.sku,
            row.product_name,
            row.quantity,
            row.unit_price,
            row.fiscal_tax_label
        );
    }
}

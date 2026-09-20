import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";

import {
    OrderStatus,
    PaymentStatus,
    PaymentMethod,
    ShippingMethod
} from "../Domain/enums/OrderStatus";

import { Order } from "../Domain/models/Order";
import { OrderItem } from "../Domain/models/OrderItem";
import { HttpError } from "../Middleware/errorMiddleware";

export type CheckoutItemInput = {
    productId: number;
    quantity: number;
};

export type CreateOrderInput = {
    userId: number;

    items: CheckoutItemInput[];

    paymentMethod: PaymentMethod;
    shippingMethod: ShippingMethod;
};

export type CreatedOrder = {
    order: Order;
    items: OrderItem[];
};

type ProductRow = RowDataPacket & {
    product_id: number;
    product_name: string;
    product_price: string;
    stock: number;
};

export class OrderService {

    private static readonly FREE_SHIPPING_LIMIT = 5000;
    private static readonly SHIPPING_PRICE = 350;

    public constructor(private db: Pool) {}

    public async createOrder(
        input: CreateOrderInput
    ): Promise<CreatedOrder> {

        if (
            !Number.isInteger(input.userId) ||
            input.userId <= 0
        ) {
            throw new HttpError(400, "Invalid user.");
        }

        if (!input.items || input.items.length === 0) {
            throw new HttpError(400, "Order must contain products.");
        }

        if (
            !Object.values(PaymentMethod)
                .includes(input.paymentMethod)
        ) {
            throw new HttpError(400, "Invalid payment method.");
        }

        if (
            !Object.values(ShippingMethod)
                .includes(input.shippingMethod)
        ) {
            throw new HttpError(400, "Invalid shipping method.");
        }

        /*
         * Spajamo isti productId ako ga frontend
         * slučajno pošalje više puta.
         */
        const quantities = new Map<number, number>();

        for (const item of input.items) {

            if (
                !Number.isInteger(item.productId) ||
                item.productId <= 0
            ) {
                throw new HttpError(400, "Invalid product id.");
            }

            if (
                !Number.isInteger(item.quantity) ||
                item.quantity <= 0
            ) {
                throw new HttpError(400, "Invalid quantity.");
            }

            quantities.set(
                item.productId,
                (quantities.get(item.productId) ?? 0)
                    + item.quantity
            );
        }

        /*
         * Sortiranje pomaže da smanjimo šansu
         * za deadlock kada više checkouta radi istovremeno.
         */
        const items = Array.from(quantities.entries())
            .map(([productId, quantity]) => ({
                productId,
                quantity
            }))
            .sort((a, b) =>
                a.productId - b.productId
            );

        const connection = await this.db.getConnection();

        try {

            await connection.beginTransaction();

            let subtotal = 0;

            const orderProducts: {
                productId: number;
                quantity: number;
                unitPrice: number;
            }[] = [];

            for (const item of items) {

                const [rows] =
                    await connection.query<ProductRow[]>(
                        `
                        SELECT
                            product_id,
                            product_name,
                            product_price,
                            stock
                        FROM product
                        WHERE product_id = ?
                        FOR UPDATE
                        `,
                        [item.productId]
                    );

                if (rows.length === 0) {
                    throw new HttpError(
                        404,
                        `Product ${item.productId} not found.`
                    );
                }

                const product = rows[0];

                if (product.stock < item.quantity) {
                    throw new HttpError(
                        409,
                        `Not enough stock for ${product.product_name}.`
                    );
                }

                const price =
                    Number(product.product_price);

                subtotal += price * item.quantity;

                orderProducts.push({
                    productId: product.product_id,
                    quantity: item.quantity,
                    unitPrice: price
                });
            }

            subtotal = this.roundMoney(subtotal);

            let shippingCost = 0;

            if (
                input.shippingMethod ===
                ShippingMethod.DELIVERY
            ) {

                shippingCost =
                    subtotal >=
                    OrderService.FREE_SHIPPING_LIMIT
                        ? 0
                        : OrderService.SHIPPING_PRICE;
            }

            const totalAmount =
                this.roundMoney(
                    subtotal + shippingCost
                );

            const [orderResult] =
                await connection.query<ResultSetHeader>(
                    `
                    INSERT INTO orders
                    (
                        user_id,
                        subtotal,
                        shipping_cost,
                        total_amount,
                        status,
                        payment_status,
                        payment_method,
                        shipping_method
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `,
                    [
                        input.userId,
                        subtotal,
                        shippingCost,
                        totalAmount,
                        OrderStatus.PENDING,
                        PaymentStatus.UNPAID,
                        input.paymentMethod,
                        input.shippingMethod
                    ]
                );

            const orderId = orderResult.insertId;

            const createdItems: OrderItem[] = [];

            for (const product of orderProducts) {

                const [itemResult] =
                    await connection.query<ResultSetHeader>(
                        `
                        INSERT INTO order_items
                        (
                            order_id,
                            product_id,
                            quantity,
                            unit_price
                        )
                        VALUES (?, ?, ?, ?)
                        `,
                        [
                            orderId,
                            product.productId,
                            product.quantity,
                            product.unitPrice
                        ]
                    );

                await connection.query(
                    `
                    UPDATE product
                    SET stock = stock - ?
                    WHERE product_id = ?
                    `,
                    [
                        product.quantity,
                        product.productId
                    ]
                );

                createdItems.push(
                    new OrderItem(
                        itemResult.insertId,
                        orderId,
                        product.productId,
                        product.quantity,
                        product.unitPrice
                    )
                );
            }

            await connection.commit();

            const order = new Order(
                orderId,
                input.userId,
                subtotal,
                shippingCost,
                totalAmount,
                OrderStatus.PENDING,
                PaymentStatus.UNPAID,
                input.paymentMethod,
                input.shippingMethod,
                new Date()
            );

            return {
                order,
                items: createdItems
            };

        } catch (error) {

            await connection.rollback();

            throw error;

        } finally {

            connection.release();
        }
    }

    private roundMoney(value: number): number {
        return Math.round(
            (value + Number.EPSILON) * 100
        ) / 100;
    }
}
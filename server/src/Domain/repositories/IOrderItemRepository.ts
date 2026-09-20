import { OrderItem } from "../models/OrderItem";

export type CreateOrderItemInput = {
    orderId: number;
    productId: number;
    quantity: number;
    unitPrice: number;
};

export interface IOrderItemRepository {
    create(item: CreateOrderItemInput): Promise<OrderItem>;
    findByOrderId(orderId: number): Promise<OrderItem[]>;

}
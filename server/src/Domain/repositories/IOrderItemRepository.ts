import { OrderItem } from "../models/OrderItem";

export type CreateOrderItemInput = {
    orderId: number;
    productId: number;
    sku: string;
    productName: string;
    quantity: number;
    unitPrice: string;
    fiscalTaxLabel: string;
};

export interface IOrderItemRepository {
    create(item: CreateOrderItemInput): Promise<OrderItem>;
    findByOrderId(orderId: number): Promise<OrderItem[]>;
}

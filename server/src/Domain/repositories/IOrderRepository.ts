import { Order } from "../models/Order";

import { OrderStatus, PaymentStatus, PaymentMethod, ShippingMethod } from "../enums/OrderStatus";

export type CreateOrderInput = {
    userId: number;
    subtotal: number;
    shippingCost: number;
    totalAmount: number;
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    paymentMethod: PaymentMethod;
    shippingMethod: ShippingMethod;
};

export interface IOrderRepository {
    create(order: CreateOrderInput): Promise<Order>;
    findById(id: number): Promise<Order | null>;
    findByUserId(userId: number): Promise<Order[]>;
    findAll(): Promise<Order[]>;
    updateStatus(id: number, status: OrderStatus ): Promise<boolean>;
    updatePaymentStatus( id: number, status: PaymentStatus): Promise<boolean>;
}
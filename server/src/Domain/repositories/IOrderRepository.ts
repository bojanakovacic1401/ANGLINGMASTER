import { Order } from "../models/Order";
import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../enums/OrderStatus";

export type CreateOrderRecordInput = {
    orderNumber: string;
    userId: number | null;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    addressLine: string | null;
    city: string | null;
    postalCode: string | null;
    countryCode: string;
    subtotal: string;
    shippingCost: string;
    totalAmount: string;
    currency: "RSD";
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    shippingMethod: ShippingMethod;
    termsVersion: string;
};

export type UserOrderSummary = { total: number; active: number; delivered: number };

export interface IOrderRepository {
    getSummaryByUserId(userId: number): Promise<UserOrderSummary>;
    create(order: CreateOrderRecordInput): Promise<Order>;
    findById(id: number): Promise<Order | null>;
    findByUserId(userId: number, limit?: number, offset?: number): Promise<Order[]>;
    findAll(limit?: number, offset?: number): Promise<Order[]>;
    updateStatus(id: number, status: OrderStatus): Promise<boolean>;
    updatePaymentStatus(id: number, status: PaymentStatus): Promise<boolean>;
}

import {
    RefundOperation,
    RefundStatus
} from "../enums/PaymentLifecycle";

export type RefundRecord = {
    refundId: number;
    paymentId: number;
    orderId: number;
    providerRefundId: string | null;
    idempotencyKey: string;
    providerRequestId: string;
    operation: RefundOperation;
    executionMode: "automatic" | "manual";
    fiscalizationRequired: boolean;
    itemsAmount: string;
    shippingAmount: string;
    amount: string;
    currency: string;
    reason: string | null;
    buyerId: string | null;
    status: RefundStatus;
    failureReason: string | null;
    manualConfirmedBy: number | null;
    manualConfirmedAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

export type RefundItemRecord = {
    refundItemId: number;
    refundId: number;
    orderItemId: number;
    sku: string;
    productName: string;
    quantity: number;
    unitPrice: string;
    fiscalTaxLabel: string | null;
};

export interface IRefundRepository {
    findById(refundId: number): Promise<RefundRecord | null>;

    findByIdempotencyKey(
        idempotencyKey: string
    ): Promise<RefundRecord | null>;

    findByOrderId(orderId: number): Promise<RefundRecord[]>;

    findItems(refundId: number): Promise<RefundItemRecord[]>;

    markSucceeded(
        refundId: number,
        providerRefundId: string
    ): Promise<void>;

    markFailed(
        refundId: number,
        failureReason: string
    ): Promise<void>;

    markPendingWithError(
        refundId: number,
        failureReason: string
    ): Promise<void>;
}

import { PaymentStatus } from "../enums/OrderStatus";
import { RefundStatus } from "../enums/AccountTokenType";

export type PaymentRecord = {
    paymentId: number;
    orderId: number;
    provider: string;
    providerPaymentId: string | null;
    providerOrderReference: string | null;
    idempotencyKey: string;
    amount: string;
    currency: string;
    status: PaymentStatus;
    checkoutUrl: string | null;
    checkoutJson: string | null;
    failureReason: string | null;
    paidAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

export interface IPaymentRepository {
    create(input: {
        orderId: number;
        provider: string;
        idempotencyKey: string;
        amount: string;
        currency: string;
        status: PaymentStatus;
    }): Promise<PaymentRecord>;

    findById(paymentId: number): Promise<PaymentRecord | null>;

    findByOrderId(orderId: number): Promise<PaymentRecord | null>;

    findByIdempotencyKey(
        idempotencyKey: string
    ): Promise<PaymentRecord | null>;

    findByProviderPaymentId(
        provider: string,
        providerPaymentId: string
    ): Promise<PaymentRecord | null>;

    findByProviderOrderReference(
        provider: string,
        providerOrderReference: string
    ): Promise<PaymentRecord | null>;

    setProviderOrderReference(
        paymentId: number,
        providerOrderReference: string
    ): Promise<void>;

    attachCheckout(
        paymentId: number,
        providerPaymentId: string | null,
        checkoutUrl: string | null,
        checkoutJson: string
    ): Promise<void>;

    attachProviderPaymentId(
        paymentId: number,
        providerPaymentId: string
    ): Promise<void>;

    updateStatus(
        paymentId: number,
        status: PaymentStatus,
        failureReason?: string | null
    ): Promise<void>;

    recordWebhookEvent(
        provider: string,
        eventId: string,
        payloadSha256: string
    ): Promise<boolean>;

    markWebhookProcessed(
        provider: string,
        eventId: string,
        processingError?: string | null
    ): Promise<void>;

    createRefund(
        paymentId: number,
        amount: string,
        reason: string | null,
        status: RefundStatus
    ): Promise<number>;

    updateRefund(
        refundId: number,
        providerRefundId: string | null,
        status: RefundStatus
    ): Promise<void>;
}

import { RefundOperation } from "../../Domain/enums/PaymentLifecycle";

export type StartPaymentInput = {
    orderId: number;
    providerOrderReference: string;
    amount: string;
    currency: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    addressLine: string | null;
    city: string | null;
    postalCode: string | null;
    countryCode: string;
    idempotencyKey: string;
};

export type RedirectCheckout = {
    type: "redirect";
    url: string;
};

export type FormPostCheckout = {
    type: "form_post";
    action: string;
    fields: Record<string, string>;
};

export type PaymentCheckoutInstruction =
    | RedirectCheckout
    | FormPostCheckout;

export type StartPaymentResult = {
    providerPaymentId: string | null;
    checkout: PaymentCheckoutInstruction;
};

export type PaymentWebhookEvent = {
    eventId: string;
    providerPaymentId: string;
    orderReference: string;
    status: "pending" | "paid" | "failed";
    amount: string;
    currency: string;
};

export type PaymentInquiryResult = {
    providerPaymentId: string;
    orderReference: string | null;
    status: "pending" | "paid" | "failed";
    transactionState: string | null;
    amount: string | null;
    currency: string | null;
};

export type RefundPaymentInput = {
    providerPaymentId: string;
    amount: string;
    currency: string;
    reason: string | null;
    providerRequestId: string;
    operation: RefundOperation;
};

export type RefundPaymentResult = {
    providerRefundId: string;
    succeeded: true;
    operation: RefundOperation;
};

export class PaymentGatewayOperationError extends Error {
    public constructor(
        message: string,
        public readonly retryable: boolean
    ) {
        super(message);
        this.name = "PaymentGatewayOperationError";
    }
}

export type RefundExecutionMode = "automatic" | "manual";

export interface IPaymentGateway {
    readonly name: string;
    readonly refundExecutionMode: RefundExecutionMode;

    startPayment(input: StartPaymentInput): Promise<StartPaymentResult>;

    verifyWebhook(
        rawBody: Buffer,
        headers: Record<string, string | string[] | undefined>
    ): Promise<PaymentWebhookEvent>;

    /**
     * Optional independent gateway inquiry used to confirm a successful
     * webhook before the merchant marks an order as paid.
     */
    inquirePayment?(
        providerPaymentId: string
    ): Promise<PaymentInquiryResult>;

    refund(input: RefundPaymentInput): Promise<RefundPaymentResult>;
}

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

export type RefundPaymentInput = {
    providerPaymentId: string;
    amount: string;
    currency: string;
    reason: string | null;
    idempotencyKey: string;
};

export type RefundPaymentResult = {
    providerRefundId: string;
    succeeded: boolean;
};

export interface IPaymentGateway {
    readonly name: string;

    startPayment(input: StartPaymentInput): Promise<StartPaymentResult>;

    verifyWebhook(
        rawBody: Buffer,
        headers: Record<string, string | string[] | undefined>
    ): Promise<PaymentWebhookEvent>;

    refund(input: RefundPaymentInput): Promise<RefundPaymentResult>;
}

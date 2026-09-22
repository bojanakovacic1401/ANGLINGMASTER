export type FiscalPaymentMethod = "cash" | "card" | "transfer";

export type FiscalLineItem = {
    sku: string;
    name: string;
    quantity: number;
    unitPrice: string;
    totalAmount: string;
    taxLabel: string;
};

export type FiscalIssueInput = {
    idempotencyKey: string;
    orderId: number;
    orderNumber: string;
    amount: string;
    currency: string;
    paymentMethod: FiscalPaymentMethod;
    customerEmail: string;
    items: FiscalLineItem[];
    buyerId?: string | null;
    referencedFiscalNumber?: string | null;
    referencedFiscalIssuedAt?: string | null;
    /** True when retrying an existing application fiscal receipt. */
    recoveryLookupFirst?: boolean;
};

export type FiscalIssueResult = {
    externalId: string;
    fiscalNumber: string;
    receiptUrl: string | null;
    providerIssuedAt: string | null;
};

export class FiscalProviderError extends Error {
    public constructor(
        message: string,
        public readonly retryable: boolean
    ) {
        super(message);
        this.name = "FiscalProviderError";
    }
}

export interface IFiscalProvider {
    readonly name: string;

    issueSale(input: FiscalIssueInput): Promise<FiscalIssueResult>;

    issueRefund(input: FiscalIssueInput): Promise<FiscalIssueResult>;
}

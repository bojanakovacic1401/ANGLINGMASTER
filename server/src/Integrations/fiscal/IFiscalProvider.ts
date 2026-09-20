export type FiscalPaymentMethod = "cash" | "card";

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
    referencedFiscalNumber?: string | null;
};

export type FiscalIssueResult = {
    externalId: string;
    fiscalNumber: string;
    receiptUrl: string | null;
};

export interface IFiscalProvider {
    readonly name: string;

    issueSale(input: FiscalIssueInput): Promise<FiscalIssueResult>;

    issueRefund(input: FiscalIssueInput): Promise<FiscalIssueResult>;
}

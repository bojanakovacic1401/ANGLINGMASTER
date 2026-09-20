export interface IFiscalProvider {
    readonly name: string;
    issue(input: { orderId: number; orderNumber: string; amount: string; currency: string; type: "sale" | "refund" }): Promise<{ externalId: string; fiscalNumber: string; receiptUrl: string | null }>;
}

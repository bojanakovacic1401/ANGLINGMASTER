import {
    FiscalReceiptStatus,
    FiscalReceiptType
} from "../enums/Fiscal";

export type FiscalReceiptRecord = {
    id: number;
    orderId: number;
    refundId: number | null;
    provider: string;
    type: FiscalReceiptType;
    idempotencyKey: string | null;
    externalId: string | null;
    fiscalNumber: string | null;
    receiptUrl: string | null;
    amount: string | null;
    currency: string;
    status: FiscalReceiptStatus;
    failureReason: string | null;
    issuedAt: Date | null;
    providerIssuedAt: string | null;
    attemptCount: number;
    createdAt: Date;
    updatedAt: Date;
};

export interface IFiscalReceiptRepository {
    createPending(input: {
        orderId: number;
        refundId?: number | null;
        provider: string;
        type: FiscalReceiptType;
        idempotencyKey: string;
        amount: string;
        currency: string;
    }): Promise<FiscalReceiptRecord>;

    findByIdempotencyKey(
        idempotencyKey: string
    ): Promise<FiscalReceiptRecord | null>;

    findByOrderId(orderId: number): Promise<FiscalReceiptRecord[]>;

    markIssued(
        id: number,
        externalId: string,
        fiscalNumber: string,
        receiptUrl: string | null,
        providerIssuedAt: string | null
    ): Promise<void>;

    markFailed(id: number, reason: string): Promise<void>;
    markPendingForRetry(id: number): Promise<void>;
}

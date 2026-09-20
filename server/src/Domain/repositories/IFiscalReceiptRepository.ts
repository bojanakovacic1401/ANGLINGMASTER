import { FiscalReceiptStatus, FiscalReceiptType } from "../enums/AccountTokenType";
export interface IFiscalReceiptRepository {
    create(orderId: number, provider: string, type: FiscalReceiptType, status: FiscalReceiptStatus): Promise<number>;
    markIssued(id: number, externalId: string, fiscalNumber: string, receiptUrl: string | null): Promise<void>;
    markFailed(id: number, reason: string): Promise<void>;
    hasIssued(orderId: number, type: FiscalReceiptType): Promise<boolean>;
}

import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { FiscalReceiptStatus, FiscalReceiptType } from "../../Domain/enums/AccountTokenType";
import { IFiscalReceiptRepository } from "../../Domain/repositories/IFiscalReceiptRepository";
export class FiscalReceiptRepository implements IFiscalReceiptRepository {
    public constructor(private db: Pool) {}
    public async create(orderId: number, provider: string, type: FiscalReceiptType, status: FiscalReceiptStatus): Promise<number> {
        const [result] = await this.db.query<ResultSetHeader>(`INSERT INTO fiscal_receipts (order_id, provider, receipt_type, status) VALUES (?, ?, ?, ?)`, [orderId, provider, type, status]);
        return result.insertId;
    }
    public async markIssued(id: number, externalId: string, fiscalNumber: string, receiptUrl: string | null): Promise<void> {
        await this.db.query<ResultSetHeader>(`UPDATE fiscal_receipts SET status = ?, external_id = ?, fiscal_number = ?, receipt_url = ?, failure_reason = NULL WHERE fiscal_receipt_id = ?`, [FiscalReceiptStatus.ISSUED, externalId, fiscalNumber, receiptUrl, id]);
    }
    public async markFailed(id: number, reason: string): Promise<void> {
        await this.db.query<ResultSetHeader>(`UPDATE fiscal_receipts SET status = ?, failure_reason = ? WHERE fiscal_receipt_id = ?`, [FiscalReceiptStatus.FAILED, reason.slice(0, 500), id]);
    }
    public async hasIssued(orderId: number, type: FiscalReceiptType): Promise<boolean> {
        const [rows] = await this.db.query<RowDataPacket[]>(`SELECT fiscal_receipt_id FROM fiscal_receipts WHERE order_id = ? AND receipt_type = ? AND status = ? LIMIT 1`, [orderId, type, FiscalReceiptStatus.ISSUED]);
        return rows.length > 0;
    }
}

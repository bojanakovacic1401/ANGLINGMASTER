import {
    Pool,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    FiscalReceiptStatus,
    FiscalReceiptType
} from "../../Domain/enums/Fiscal";
import {
    FiscalReceiptRecord,
    IFiscalReceiptRepository
} from "../../Domain/repositories/IFiscalReceiptRepository";

type FiscalReceiptRow = RowDataPacket & {
    fiscal_receipt_id: number;
    order_id: number;
    refund_id: number | null;
    provider: string;
    receipt_type: FiscalReceiptType;
    idempotency_key: string | null;
    external_id: string | null;
    fiscal_number: string | null;
    receipt_url: string | null;
    amount: string | null;
    currency: string;
    status: FiscalReceiptStatus;
    failure_reason: string | null;
    issued_at: Date | null;
    provider_issued_at: string | null;
    attempt_count: number;
    created_at: Date;
    updated_at: Date;
};

export class FiscalReceiptRepository implements IFiscalReceiptRepository {
    public constructor(private db: Pool) {}

    public async createPending(input: {
        orderId: number;
        refundId?: number | null;
        provider: string;
        type: FiscalReceiptType;
        idempotencyKey: string;
        amount: string;
        currency: string;
    }): Promise<FiscalReceiptRecord> {
        try {
            const [result] = await this.db.query<ResultSetHeader>(
                `
                INSERT INTO fiscal_receipts
                (
                    order_id,
                    refund_id,
                    provider,
                    receipt_type,
                    idempotency_key,
                    amount,
                    currency,
                    status,
                    attempt_count,
                    last_attempt_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
                `,
                [
                    input.orderId,
                    input.refundId ?? null,
                    input.provider,
                    input.type,
                    input.idempotencyKey,
                    input.amount,
                    input.currency,
                    FiscalReceiptStatus.PENDING
                ]
            );

            const created = await this.findById(result.insertId);

            if (!created) {
                throw new Error("Fiscal receipt could not be reloaded.");
            }

            return created;
        } catch (error) {
            if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
                const existing = await this.findByIdempotencyKey(
                    input.idempotencyKey
                );

                if (existing) {
                    return existing;
                }
            }

            throw error;
        }
    }

    public async findByIdempotencyKey(
        idempotencyKey: string
    ): Promise<FiscalReceiptRecord | null> {
        const [rows] = await this.db.query<FiscalReceiptRow[]>(
            `${this.baseSelect()}
             WHERE idempotency_key = ?
             LIMIT 1`,
            [idempotencyKey]
        );

        return rows.length === 0 ? null : this.map(rows[0]);
    }

    public async findByOrderId(
        orderId: number
    ): Promise<FiscalReceiptRecord[]> {
        const [rows] = await this.db.query<FiscalReceiptRow[]>(
            `${this.baseSelect()}
             WHERE order_id = ?
             ORDER BY created_at DESC`,
            [orderId]
        );

        return rows.map((row) => this.map(row));
    }

    public async markIssued(
        id: number,
        externalId: string,
        fiscalNumber: string,
        receiptUrl: string | null,
        providerIssuedAt: string | null
    ): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE fiscal_receipts
            SET status = ?,
                external_id = ?,
                fiscal_number = ?,
                receipt_url = ?,
                provider_issued_at = ?,
                failure_reason = NULL,
                issued_at = COALESCE(issued_at, CURRENT_TIMESTAMP),
                last_attempt_at = CURRENT_TIMESTAMP
            WHERE fiscal_receipt_id = ?
            `,
            [
                FiscalReceiptStatus.ISSUED,
                externalId,
                fiscalNumber,
                receiptUrl,
                providerIssuedAt,
                id
            ]
        );
    }

    public async markFailed(id: number, reason: string): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE fiscal_receipts
            SET status = ?,
                failure_reason = ?,
                last_attempt_at = CURRENT_TIMESTAMP
            WHERE fiscal_receipt_id = ?
            `,
            [
                FiscalReceiptStatus.FAILED,
                reason.slice(0, 500),
                id
            ]
        );
    }

    public async markPendingForRetry(id: number): Promise<void> {
        await this.db.query<ResultSetHeader>(
            `
            UPDATE fiscal_receipts
            SET status = ?,
                failure_reason = NULL,
                attempt_count = attempt_count + 1,
                last_attempt_at = CURRENT_TIMESTAMP
            WHERE fiscal_receipt_id = ?
            `,
            [FiscalReceiptStatus.PENDING, id]
        );
    }

    private async findById(
        id: number
    ): Promise<FiscalReceiptRecord | null> {
        const [rows] = await this.db.query<FiscalReceiptRow[]>(
            `${this.baseSelect()}
             WHERE fiscal_receipt_id = ?
             LIMIT 1`,
            [id]
        );

        return rows.length === 0 ? null : this.map(rows[0]);
    }

    private baseSelect(): string {
        return `
            SELECT
                fiscal_receipt_id,
                order_id,
                refund_id,
                provider,
                receipt_type,
                idempotency_key,
                external_id,
                fiscal_number,
                receipt_url,
                amount,
                currency,
                status,
                failure_reason,
                issued_at,
                provider_issued_at,
                attempt_count,
                created_at,
                updated_at
            FROM fiscal_receipts
        `;
    }

    private map(row: FiscalReceiptRow): FiscalReceiptRecord {
        return {
            id: row.fiscal_receipt_id,
            orderId: row.order_id,
            refundId: row.refund_id,
            provider: row.provider,
            type: row.receipt_type,
            idempotencyKey: row.idempotency_key,
            externalId: row.external_id,
            fiscalNumber: row.fiscal_number,
            receiptUrl: row.receipt_url,
            amount: row.amount,
            currency: row.currency,
            status: row.status,
            failureReason: row.failure_reason,
            issuedAt: row.issued_at,
            providerIssuedAt: row.provider_issued_at,
            attemptCount: row.attempt_count,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }
}

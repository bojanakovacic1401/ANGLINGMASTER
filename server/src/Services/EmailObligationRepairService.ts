import { Pool, RowDataPacket } from "mysql2/promise";
import { FiscalReceiptStatus } from "../Domain/enums/Fiscal";
import { RefundStatus } from "../Domain/enums/PaymentLifecycle";
import { IOrderRepository } from "../Domain/repositories/IOrderRepository";
import { EmailService } from "./EmailService";

type MissingFiscalEmailRow = RowDataPacket & {
    fiscal_receipt_id: number;
    order_number: string;
    customer_email: string;
    fiscal_number: string;
    receipt_url: string | null;
};

type MissingRefundEmailRow = RowDataPacket & {
    refund_id: number;
    order_id: number;
    amount: string;
};

/**
 * Reconstructs operational email obligations from durable business state.
 *
 * Fiscal receipts and successful refunds are authoritative records. If their
 * initial email_outbox INSERT failed after the business operation had already
 * succeeded, this service recreates the missing outbox row. EmailService uses
 * deterministic dedupe keys, so concurrent repair passes remain idempotent.
 */
export class EmailObligationRepairService {
    public constructor(
        private db: Pool,
        private orders: IOrderRepository,
        private emailService: EmailService
    ) {}

    public async repairMissing(limitPerType = 20): Promise<number> {
        if (
            !Number.isInteger(limitPerType) ||
            limitPerType < 1 ||
            limitPerType > 100
        ) {
            throw new Error(
                "Email obligation repair limit must be between 1 and 100."
            );
        }

        const fiscalRepaired = await this.repairFiscalReceiptEmails(
            limitPerType
        );
        const refundRepaired = await this.repairRefundEmails(limitPerType);

        return fiscalRepaired + refundRepaired;
    }

    private async repairFiscalReceiptEmails(limit: number): Promise<number> {
        const [rows] = await this.db.query<MissingFiscalEmailRow[]>(
            `
            SELECT
                fr.fiscal_receipt_id,
                o.order_number,
                o.customer_email,
                fr.fiscal_number,
                fr.receipt_url
            FROM fiscal_receipts fr
            INNER JOIN orders o
                ON o.order_id = fr.order_id
            LEFT JOIN email_outbox eo
                ON eo.dedupe_key = CONCAT(
                    'fiscal-receipt/',
                    o.order_number,
                    '/',
                    fr.fiscal_number
                )
            WHERE fr.status = ?
              AND fr.fiscal_number IS NOT NULL
              AND eo.email_outbox_id IS NULL
            ORDER BY COALESCE(fr.issued_at, fr.updated_at) ASC,
                     fr.fiscal_receipt_id ASC
            LIMIT ?
            `,
            [FiscalReceiptStatus.ISSUED, limit]
        );

        let repaired = 0;

        for (const row of rows) {
            try {
                await this.emailService.sendFiscalReceipt(
                    row.customer_email,
                    row.order_number,
                    row.fiscal_number,
                    row.receipt_url
                );
                repaired += 1;
            } catch (error) {
                console.error(
                    "Failed to repair missing fiscal receipt email obligation",
                    row.fiscal_receipt_id,
                    error
                );
            }
        }

        return repaired;
    }

    private async repairRefundEmails(limit: number): Promise<number> {
        const [rows] = await this.db.query<MissingRefundEmailRow[]>(
            `
            SELECT
                r.refund_id,
                p.order_id,
                r.amount
            FROM refunds r
            INNER JOIN payments p
                ON p.payment_id = r.payment_id
            INNER JOIN orders o
                ON o.order_id = p.order_id
            LEFT JOIN email_outbox eo
                ON eo.dedupe_key = CONCAT(
                    'refund-succeeded/',
                    o.order_number,
                    '/',
                    r.refund_id
                )
            WHERE r.status = ?
              AND eo.email_outbox_id IS NULL
            ORDER BY COALESCE(r.completed_at, r.updated_at) ASC,
                     r.refund_id ASC
            LIMIT ?
            `,
            [RefundStatus.SUCCEEDED, limit]
        );

        let repaired = 0;

        for (const row of rows) {
            try {
                const order = await this.orders.findById(row.order_id);

                if (!order) {
                    console.error(
                        "Cannot repair refund email because order is missing",
                        row.refund_id,
                        row.order_id
                    );
                    continue;
                }

                await this.emailService.sendRefundSucceeded(
                    order,
                    row.amount,
                    row.refund_id
                );
                repaired += 1;
            } catch (error) {
                console.error(
                    "Failed to repair missing refund email obligation",
                    row.refund_id,
                    error
                );
            }
        }

        return repaired;
    }
}

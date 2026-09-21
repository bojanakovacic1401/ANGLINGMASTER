import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { RefundStatus } from "../Domain/enums/PaymentLifecycle";
import { IAuditRepository } from "../Domain/repositories/IAuditRepository";
import { HttpError } from "../Middleware/errorMiddleware";
import { RefundService, RefundView } from "./RefundService";
import { EmailService } from "./EmailService";

export type PaymentReconciliationStatus =
    | "pending"
    | "awaiting_refund"
    | "resolved"
    | "failed";

export type PaymentReconciliationJob = {
    id: number;
    paymentId: number;
    orderId: number;
    refundId: number | null;
    reason:
        | "late_payment_cancelled"
        | "late_payment_stock_released"
        | "duplicate_successful_payment";
    status: PaymentReconciliationStatus;
    attempts: number;
    lastError: string | null;
    lastAlertedAt: Date | null;
    resolvedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

type JobRow = RowDataPacket & {
    reconciliation_job_id: number;
    payment_id: number;
    order_id: number;
    refund_id: number | null;
    reason: PaymentReconciliationJob["reason"];
    status: PaymentReconciliationStatus;
    attempts: number;
    last_error: string | null;
    last_alerted_at: Date | null;
    resolved_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

type OrderItemRow = RowDataPacket & {
    order_item_id: number;
    quantity: number;
};

type ShippingRow = RowDataPacket & {
    shipping_cost: string;
};

type AdminEmailRow = RowDataPacket & {
    email: string;
};

export class PaymentReconciliationService {
    public constructor(
        private db: Pool,
        private refundService: RefundService,
        private audit: IAuditRepository,
        private emailService: EmailService
    ) {}

    public async listOpen(
        limit = 100
    ): Promise<PaymentReconciliationJob[]> {
        if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
            throw new HttpError(400, "Invalid reconciliation limit.");
        }

        const [rows] = await this.db.query<JobRow[]>(
            `SELECT
                reconciliation_job_id,
                payment_id,
                order_id,
                refund_id,
                reason,
                status,
                attempts,
                last_error,
                last_alerted_at,
                resolved_at,
                created_at,
                updated_at
             FROM payment_reconciliation_jobs
             WHERE status <> 'resolved'
             ORDER BY created_at ASC, reconciliation_job_id ASC
             LIMIT ?`,
            [limit]
        );

        return rows.map((row) => this.map(row));
    }

    public async startRequiredRefund(
        adminUserId: number,
        jobId: number
    ): Promise<{ job: PaymentReconciliationJob; refund: RefundView }> {
        this.positiveId(adminUserId, "admin user id");
        this.positiveId(jobId, "reconciliation job id");

        const job = await this.get(jobId);

        if (!job) {
            throw new HttpError(404, "Reconciliation job not found.");
        }

        if (job.status === "resolved") {
            throw new HttpError(409, "Reconciliation job is already resolved.");
        }

        const [itemRows] = await this.db.query<OrderItemRow[]>(
            `SELECT order_item_id, quantity
             FROM order_items
             WHERE order_id = ?
             ORDER BY order_item_id ASC`,
            [job.orderId]
        );

        if (itemRows.length === 0) {
            throw new HttpError(409, "Order has no refundable items.");
        }

        const [shippingRows] = await this.db.query<ShippingRow[]>(
            `SELECT shipping_cost
             FROM orders
             WHERE order_id = ?
             LIMIT 1`,
            [job.orderId]
        );

        if (shippingRows.length === 0) {
            throw new HttpError(404, "Order not found.");
        }

        const refund = await this.refundService.createRefund(
            adminUserId,
            job.orderId,
            `reconciliation-${job.id}`,
            {
                items: itemRows.map((item) => ({
                    orderItemId: item.order_item_id,
                    quantity: item.quantity
                })),
                refundShipping: Number(shippingRows[0].shipping_cost) > 0,
                reason: `Required reconciliation for ${job.reason}.`,
                fiscalizationRequired: false
            }
        );

        const nextStatus: PaymentReconciliationStatus =
            refund.status === RefundStatus.SUCCEEDED
                ? "resolved"
                : "awaiting_refund";

        await this.db.query<ResultSetHeader>(
            `UPDATE payment_reconciliation_jobs
             SET refund_id = COALESCE(refund_id, ?),
                 status = ?,
                 attempts = attempts + 1,
                 last_error = NULL,
                 resolved_at = CASE
                    WHEN ? = 'resolved' THEN COALESCE(resolved_at, CURRENT_TIMESTAMP)
                    ELSE resolved_at
                 END
             WHERE reconciliation_job_id = ?`,
            [refund.refundId, nextStatus, nextStatus, job.id]
        );

        await this.audit.create({
            actorUserId: adminUserId,
            action: "payment_reconciliation.refund_started",
            entityType: "payment_reconciliation_job",
            entityId: String(job.id),
            metadata: {
                orderId: job.orderId,
                paymentId: job.paymentId,
                refundId: refund.refundId,
                refundStatus: refund.status,
                reason: job.reason
            }
        });

        const updated = await this.get(job.id);

        if (!updated) {
            throw new Error("Reconciliation job disappeared after update.");
        }

        return { job: updated, refund };
    }

    public async alertOpenJobs(): Promise<number> {
        const [totalRows] = await this.db.query<
            (RowDataPacket & { total: number })[]
        >(
            `SELECT COUNT(*) AS total
             FROM payment_reconciliation_jobs
             WHERE status <> 'resolved'`
        );

        const total = Number(totalRows[0]?.total ?? 0);

        if (total === 0) {
            return 0;
        }

        const [dueRows] = await this.db.query<
            (RowDataPacket & { total: number })[]
        >(
            `SELECT COUNT(*) AS total
             FROM payment_reconciliation_jobs
             WHERE status <> 'resolved'
               AND (
                    last_alerted_at IS NULL OR
                    last_alerted_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE)
               )`
        );

        if (Number(dueRows[0]?.total ?? 0) === 0) {
            return total;
        }

        const [admins] = await this.db.query<AdminEmailRow[]>(
            `SELECT email
             FROM users
             WHERE role = 'admin'
               AND is_active = TRUE
               AND email_verified_at IS NOT NULL`
        );

        for (const admin of admins) {
            await this.emailService.sendPaymentReconciliationAlert(
                admin.email,
                total
            );
        }

        await this.db.query<ResultSetHeader>(
            `UPDATE payment_reconciliation_jobs
             SET last_alerted_at = CURRENT_TIMESTAMP
             WHERE status <> 'resolved'
               AND (
                    last_alerted_at IS NULL OR
                    last_alerted_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 5 MINUTE)
               )`
        );

        console.error(
            `[SECURITY/FINANCE] ${total} unresolved payment reconciliation job(s) require admin attention.`
        );

        return total;
    }

    private async get(jobId: number): Promise<PaymentReconciliationJob | null> {
        const [rows] = await this.db.query<JobRow[]>(
            `SELECT
                reconciliation_job_id,
                payment_id,
                order_id,
                refund_id,
                reason,
                status,
                attempts,
                last_error,
                last_alerted_at,
                resolved_at,
                created_at,
                updated_at
             FROM payment_reconciliation_jobs
             WHERE reconciliation_job_id = ?
             LIMIT 1`,
            [jobId]
        );

        return rows.length ? this.map(rows[0]) : null;
    }

    private map(row: JobRow): PaymentReconciliationJob {
        return {
            id: row.reconciliation_job_id,
            paymentId: row.payment_id,
            orderId: row.order_id,
            refundId: row.refund_id,
            reason: row.reason,
            status: row.status,
            attempts: row.attempts,
            lastError: row.last_error,
            lastAlertedAt: row.last_alerted_at,
            resolvedAt: row.resolved_at,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }

    private positiveId(value: number, label: string): void {
        if (!Number.isSafeInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${label}.`);
        }
    }
}

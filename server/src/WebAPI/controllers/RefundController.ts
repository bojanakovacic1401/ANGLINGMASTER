import {
    NextFunction,
    Request,
    Response
} from "express";
import { UserRole } from "../../Domain/enums/UserRole";
import {
    RefundOperation
} from "../../Domain/enums/PaymentLifecycle";
import { hasLiveAdminAccess } from "../../Middleware/authMiddleware";
import { HttpError } from "../../Middleware/errorMiddleware";
import { RefundService } from "../../Services/RefundService";
import { AdminService } from "../../Services/AdminService";
import { customerRefundView } from "../presenters/customerViews";

export class RefundController {
    public constructor(
        private refundService: RefundService,
        private adminService: AdminService
    ) {}

    public create = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminUserId = await this.requireFinancialAdmin(req);
            const orderId = this.paramNumber(
                req.params.orderId,
                "order id"
            );

            const rawIdempotencyKey =
                req.headers["idempotency-key"];

            const idempotencyKey = Array.isArray(rawIdempotencyKey)
                ? rawIdempotencyKey[0]
                : rawIdempotencyKey;

            if (!idempotencyKey) {
                throw new HttpError(
                    400,
                    "Idempotency-Key header is required."
                );
            }

            const operationValue = req.body?.operation;
            let operation: RefundOperation | undefined;

            if (operationValue !== undefined) {
                if (
                    operationValue !== RefundOperation.RETURN &&
                    operationValue !== RefundOperation.VOID
                ) {
                    throw new HttpError(
                        400,
                        "operation must be 'return' or 'void'."
                    );
                }

                operation = operationValue;
            }

            const refund = await this.refundService.createRefund(
                adminUserId,
                orderId,
                idempotencyKey,
                {
                    items: Array.isArray(req.body?.items)
                        ? req.body.items
                        : [],
                    refundShipping: req.body?.refundShipping === true,
                    reason:
                        typeof req.body?.reason === "string"
                            ? req.body.reason
                            : null,
                    operation
                }
            );

            res.status(201).json({ refund });
        } catch (error) {
            next(error);
        }
    };

    public retry = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminUserId = await this.requireFinancialAdmin(req);
            const refundId = this.paramNumber(
                req.params.refundId,
                "refund id"
            );

            const refund = await this.refundService.retryPendingRefund(
                adminUserId,
                refundId
            );

            res.status(200).json({ refund });
        } catch (error) {
            next(error);
        }
    };

    public confirmManual = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const adminUserId = await this.requireFinancialAdmin(req);
            const refundId = this.paramNumber(
                req.params.refundId,
                "refund id"
            );

            const providerRefundId =
                typeof req.body?.providerRefundId === "string"
                    ? req.body.providerRefundId
                    : "";

            const refund = await this.refundService.confirmManualRefund(
                adminUserId,
                refundId,
                providerRefundId
            );

            res.status(200).json({ refund });
        } catch (error) {
            next(error);
        }
    };

    public listForOrder = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const orderId = this.paramNumber(
                req.params.orderId,
                "order id"
            );

            const isAdmin = await hasLiveAdminAccess(req);

            const refunds = await this.refundService.getRefundsForOrder(
                req.user.id,
                orderId,
                isAdmin
            );

            res.status(200).json({
                refunds: isAdmin
                    ? refunds
                    : refunds.map(customerRefundView)
            });
        } catch (error) {
            next(error);
        }
    };

    private async requireFinancialAdmin(req: Request): Promise<number> {
        if (!req.user) {
            throw new HttpError(401, "Authentication required.");
        }

        if (req.user.role !== UserRole.ADMIN) {
            throw new HttpError(403, "Admin access required.");
        }

        await this.adminService.verifyStepUp(req.user.id, {
            password: req.body?.password,
            code: req.body?.code,
            recoveryCode: req.body?.recoveryCode
        });

        return req.user.id;
    }

    private paramNumber(
        raw: string | string[] | undefined,
        label: string
    ): number {
        if (!raw || Array.isArray(raw)) {
            throw new HttpError(400, `Invalid ${label}.`);
        }

        const value = Number(raw);

        if (!Number.isInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${label}.`);
        }

        return value;
    }
}

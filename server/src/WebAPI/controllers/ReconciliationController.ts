import { NextFunction, Request, Response } from "express";
import { HttpError } from "../../Middleware/errorMiddleware";
import { AdminService } from "../../Services/AdminService";
import { PaymentReconciliationService } from "../../Services/PaymentReconciliationService";

export class ReconciliationController {
    public constructor(
        private reconciliation: PaymentReconciliationService,
        private admin: AdminService
    ) {}

    public list = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const limit = Number(req.query.limit ?? 100);
            const jobs = await this.reconciliation.listOpen(limit);
            res.status(200).json({ jobs });
        } catch (error) {
            next(error);
        }
    };

    public startRefund = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            await this.admin.verifyStepUp(req.user.id, {
                password: req.body.password,
                code: req.body.code,
                recoveryCode: req.body.recoveryCode
            });

            const jobId = Number(req.params.jobId);
            const result = await this.reconciliation.startRequiredRefund(
                req.user.id,
                jobId
            );

            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    };
}

import {
    NextFunction,
    Request,
    Response
} from "express";
import { UserRole } from "../../Domain/enums/UserRole";
import { hasLiveAdminAccess } from "../../Middleware/authMiddleware";
import { HttpError } from "../../Middleware/errorMiddleware";
import { FiscalService } from "../../Services/FiscalService";
import { AdminService } from "../../Services/AdminService";
import { customerFiscalView } from "../presenters/customerViews";

export class FiscalController {
    public constructor(
        private fiscalService: FiscalService,
        private adminService: AdminService
    ) {}

    public receiptsForOrder = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const isAdmin = await hasLiveAdminAccess(req);

            const receipts = await this.fiscalService.getReceiptsForOrder(
                req.user.id,
                Number(req.params.orderId),
                isAdmin
            );

            res.status(200).json({
                receipts: isAdmin
                    ? receipts
                    : receipts.map(customerFiscalView)
            });
        } catch (error) {
            next(error);
        }
    };

    public retrySaleForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.requireFinancialAdmin(req);
            await this.fiscalService.retrySale(
                Number(req.params.orderId)
            );

            res.status(202).json({
                message: "Fiscal sale retry has been queued."
            });
        } catch (error) {
            next(error);
        }
    };

    public retryRefundForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.requireFinancialAdmin(req);
            await this.fiscalService.retryRefund(
                Number(req.params.orderId),
                Number(req.params.refundId)
            );

            res.status(202).json({
                message: "Fiscal refund retry has been queued."
            });
        } catch (error) {
            next(error);
        }
    };

    public processQueueForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.requireFinancialAdmin(req);
            const processed = await this.fiscalService.processPendingJobs(
                Number(req.body?.limit ?? 10)
            );

            res.status(200).json({ processed });
        } catch (error) {
            next(error);
        }
    };

    private async requireFinancialAdmin(req: Request): Promise<void> {
        if (!req.user || req.user.role !== UserRole.ADMIN) {
            throw new HttpError(403, "Admin access required.");
        }

        await this.adminService.verifyStepUp(req.user.id, {
            password: req.body?.password,
            code: req.body?.code,
            recoveryCode: req.body?.recoveryCode
        });
    }
}

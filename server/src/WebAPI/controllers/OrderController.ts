import { NextFunction, Request, Response } from "express";
import { UserRole } from "../../Domain/enums/UserRole";
import { OrderStatus } from "../../Domain/enums/OrderStatus";
import { IAuditRepository } from "../../Domain/repositories/IAuditRepository";
import { hasLiveAdminAccess } from "../../Middleware/authMiddleware";
import { HttpError } from "../../Middleware/errorMiddleware";
import { AdminService } from "../../Services/AdminService";
import { OrderService } from "../../Services/OrderService";

export class OrderController {
    public constructor(
        private orderService: OrderService,
        private adminService: AdminService,
        private audit: IAuditRepository
    ) {}

    public create = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const rawIdempotencyKey = req.headers["idempotency-key"];

            if (
                typeof rawIdempotencyKey !== "string" ||
                !rawIdempotencyKey.trim()
            ) {
                throw new HttpError(
                    400,
                    "Idempotency-Key header is required for checkout."
                );
            }

            const created = await this.orderService.createOrder(
                req.user.id,
                req.body,
                rawIdempotencyKey.trim()
            );

            res.status(201).json(created);
        } catch (error) {
            next(error);
        }
    };

    public mine = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const page = Number(req.query.page ?? 1);
            const pageSize = Number(req.query.pageSize ?? 30);
            const orders = await this.orderService.getMyOrders(
                req.user.id,
                page,
                pageSize
            );

            res.status(200).json({ orders, page, pageSize });
        } catch (error) {
            next(error);
        }
    };

    public one = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const isAdmin = await hasLiveAdminAccess(req);

            const order = await this.orderService.getOrderForUser(
                Number(req.params.id),
                req.user.id,
                isAdmin
            );

            res.status(200).json(order);
        } catch (error) {
            next(error);
        }
    };

    public allForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const page = Number(req.query.page ?? 1);
            const pageSize = Number(req.query.pageSize ?? 50);
            const orders = await this.orderService.getAllOrdersForAdmin(
                page,
                pageSize
            );

            res.status(200).json({ orders, page, pageSize });
        } catch (error) {
            next(error);
        }
    };

    public updateStatusForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const actorUserId = this.requireAdmin(req);
            const orderId = Number(req.params.id);
            const status = req.body.status as OrderStatus;

            await this.orderService.advanceOrderStatus(orderId, status);
            await this.audit.create({
                actorUserId,
                action: "order.status_changed",
                entityType: "order",
                entityId: String(orderId),
                requestId: req.requestId ?? null,
                ipAddress: req.ip?.slice(0, 64) ?? null,
                metadata: { status }
            });

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public confirmCodForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const actorUserId = await this.requireFinancialAdmin(req);
            const orderId = Number(req.params.id);

            await this.orderService.confirmCashOnDeliveryOrder(
                orderId,
                actorUserId
            );

            await this.audit.create({
                actorUserId,
                action: "order.cod_confirmed",
                entityType: "order",
                entityId: String(orderId),
                requestId: req.requestId ?? null,
                ipAddress: req.ip?.slice(0, 64) ?? null
            });

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public markCashPaidForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const actorUserId = await this.requireFinancialAdmin(req);
            const orderId = Number(req.params.id);

            await this.orderService.markCashPaymentPaid(orderId);

            await this.audit.create({
                actorUserId,
                action: "order.cash_marked_paid",
                entityType: "order",
                entityId: String(orderId),
                requestId: req.requestId ?? null,
                ipAddress: req.ip?.slice(0, 64) ?? null
            });

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public cancelForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const actorUserId = await this.requireFinancialAdmin(req);
            const orderId = Number(req.params.id);

            await this.orderService.cancelOrderByAdmin(orderId);

            await this.audit.create({
                actorUserId,
                action: "order.cancelled",
                entityType: "order",
                entityId: String(orderId),
                requestId: req.requestId ?? null,
                ipAddress: req.ip?.slice(0, 64) ?? null
            });

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    private requireAdmin(req: Request): number {
        if (!req.user) {
            throw new HttpError(401, "Authentication required.");
        }

        if (req.user.role !== UserRole.ADMIN) {
            throw new HttpError(403, "Admin access required.");
        }

        return req.user.id;
    }

    private async requireFinancialAdmin(req: Request): Promise<number> {
        const userId = this.requireAdmin(req);

        await this.adminService.verifyStepUp(userId, {
            password: req.body?.password,
            code: req.body?.code,
            recoveryCode: req.body?.recoveryCode
        });

        return userId;
    }
}

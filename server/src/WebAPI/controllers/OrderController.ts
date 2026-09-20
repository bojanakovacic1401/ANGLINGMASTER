import { NextFunction, Request, Response } from "express";
import { UserRole } from "../../Domain/enums/UserRole";
import { OrderStatus } from "../../Domain/enums/OrderStatus";
import { HttpError } from "../../Middleware/errorMiddleware";
import { OrderService } from "../../Services/OrderService";

export class OrderController {
    public constructor(private orderService: OrderService) {}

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

            const order = await this.orderService.getOrderForUser(
                Number(req.params.id),
                req.user.id,
                req.user.role === UserRole.ADMIN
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
            const status = req.body.status as OrderStatus;
            await this.orderService.advanceOrderStatus(
                Number(req.params.id),
                status
            );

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
            await this.orderService.markCashPaymentPaid(
                Number(req.params.id)
            );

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
            await this.orderService.cancelOrderByAdmin(
                Number(req.params.id)
            );

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };
}

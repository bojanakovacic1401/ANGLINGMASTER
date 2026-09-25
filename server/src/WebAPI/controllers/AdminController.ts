import {
    NextFunction,
    Request,
    Response
} from "express";
import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../../Domain/enums/OrderStatus";
import {
    RefundOperation,
    RefundStatus
} from "../../Domain/enums/PaymentLifecycle";
import { ShipmentStatus } from "../../Domain/enums/Shipping";
import { UserRole } from "../../Domain/enums/UserRole";
import { HttpError } from "../../Middleware/errorMiddleware";
import { AdminService } from "../../Services/AdminService";
import { ProductService } from "../../Services/ProductService";
import { ProductImageService } from "../../Services/ProductImageService";

export class AdminController {
    public constructor(
        private adminService: AdminService,
        private productService: ProductService,
        private productImageService: ProductImageService
    ) {}

    public dashboard = async (
        _req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const metrics = await this.adminService.getDashboard();
            res.status(200).json({ metrics });
        } catch (error) {
            next(error);
        }
    };

    public users = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await this.adminService.listUsers(
                {
                    search: this.query(req, "search"),
                    role: this.query(req, "role") as UserRole | undefined,
                    isActive: this.booleanQuery(req, "isActive"),
                    emailVerified: this.booleanQuery(req, "emailVerified")
                },
                this.page(req),
                this.pageSize(req)
            );

            res.status(200).json({
                users: result.items,
                page: result.page,
                pageSize: result.pageSize,
                total: result.total,
                totalPages: result.totalPages
            });
        } catch (error) {
            next(error);
        }
    };

    public user = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const user = await this.adminService.getUser(
                Number(req.params.userId)
            );

            res.status(200).json({ user });
        } catch (error) {
            next(error);
        }
    };

    public setUserActive = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const actorUserId = this.actorId(req);
            const user = await this.adminService.setUserActive(
                actorUserId,
                Number(req.params.userId),
                Boolean(req.body.isActive),
                {
                    password: req.body.password,
                    code: req.body.code,
                    recoveryCode: req.body.recoveryCode
                },
                this.context(req)
            );

            res.status(200).json({ user });
        } catch (error) {
            next(error);
        }
    };

    public setUserRole = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const actorUserId = this.actorId(req);
            const user = await this.adminService.setUserRole(
                actorUserId,
                Number(req.params.userId),
                req.body.role as UserRole,
                {
                    password: req.body.password,
                    code: req.body.code,
                    recoveryCode: req.body.recoveryCode
                },
                this.context(req)
            );

            res.status(200).json({ user });
        } catch (error) {
            next(error);
        }
    };

    public revokeUserSessions = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const count = await this.adminService.revokeUserSessions(
                this.actorId(req),
                Number(req.params.userId),
                {
                    password: req.body.password,
                    code: req.body.code,
                    recoveryCode: req.body.recoveryCode
                },
                this.context(req)
            );

            res.status(200).json({ revokedSessions: count });
        } catch (error) {
            next(error);
        }
    };

    public products = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const thresholdRaw = this.query(req, "lowStockThreshold");
            const result = await this.adminService.listProducts(
                {
                    search: this.query(req, "search"),
                    category: this.query(req, "category"),
                    isActive: this.booleanQuery(req, "isActive"),
                    stockState: this.query(req, "stockState") as
                        | "all"
                        | "in_stock"
                        | "out_of_stock"
                        | "low_stock"
                        | undefined,
                    lowStockThreshold: thresholdRaw
                        ? Number(thresholdRaw)
                        : 5
                },
                this.page(req),
                this.pageSize(req)
            );

            res.status(200).json({
                products: result.items,
                page: result.page,
                pageSize: result.pageSize,
                total: result.total,
                totalPages: result.totalPages
            });
        } catch (error) {
            next(error);
        }
    };

    public product = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const product = await this.productService.getById(
                Number(req.params.productId),
                true
            );

            res.status(200).json({ product });
        } catch (error) {
            next(error);
        }
    };

    public productImages = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const images = await this.productImageService.list(
                Number(req.params.productId),
                true
            );

            res.status(200).json({ images });
        } catch (error) {
            next(error);
        }
    };

    public setProductActive = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.adminService.setProductActive(
                this.actorId(req),
                Number(req.params.productId),
                Boolean(req.body.isActive),
                this.context(req)
            );

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public orders = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await this.adminService.listOrders(
                {
                    search: this.query(req, "search"),
                    status: this.query(req, "status") as OrderStatus | undefined,
                    paymentStatus: this.query(req, "paymentStatus") as PaymentStatus | undefined,
                    paymentMethod: this.query(req, "paymentMethod") as PaymentMethod | undefined,
                    shippingMethod: this.query(req, "shippingMethod") as ShippingMethod | undefined
                },
                this.page(req),
                this.pageSize(req)
            );

            res.status(200).json({
                orders: result.items,
                page: result.page,
                pageSize: result.pageSize,
                total: result.total,
                totalPages: result.totalPages
            });
        } catch (error) {
            next(error);
        }
    };

    public payments = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await this.adminService.listPayments(
                {
                    orderId: this.numberQuery(req, "orderId"),
                    status: this.query(req, "status") as PaymentStatus | undefined,
                    provider: this.query(req, "provider")
                },
                this.page(req),
                this.pageSize(req)
            );

            res.status(200).json({
                payments: result.items,
                page: result.page,
                pageSize: result.pageSize,
                total: result.total,
                totalPages: result.totalPages
            });
        } catch (error) {
            next(error);
        }
    };

    public refunds = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await this.adminService.listRefunds(
                {
                    orderId: this.numberQuery(req, "orderId"),
                    status: this.query(req, "status") as RefundStatus | undefined,
                    operation: this.query(req, "operation") as RefundOperation | undefined,
                    executionMode: this.query(req, "executionMode") as
                        | "automatic"
                        | "manual"
                        | undefined
                },
                this.page(req),
                this.pageSize(req)
            );

            res.status(200).json({
                refunds: result.items,
                page: result.page,
                pageSize: result.pageSize,
                total: result.total,
                totalPages: result.totalPages
            });
        } catch (error) {
            next(error);
        }
    };

    public shipments = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await this.adminService.listShipments(
                {
                    orderId: this.numberQuery(req, "orderId"),
                    status: this.query(req, "status") as ShipmentStatus | undefined,
                    carrier: this.query(req, "carrier")
                },
                this.page(req),
                this.pageSize(req)
            );

            res.status(200).json({
                shipments: result.items,
                page: result.page,
                pageSize: result.pageSize,
                total: result.total,
                totalPages: result.totalPages
            });
        } catch (error) {
            next(error);
        }
    };

    public auditLogs = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const result = await this.adminService.listAuditLogs(
                {
                    actorUserId: this.numberQuery(req, "actorUserId"),
                    action: this.query(req, "action"),
                    entityType: this.query(req, "entityType"),
                    entityId: this.query(req, "entityId")
                },
                this.page(req),
                this.pageSize(req)
            );

            res.status(200).json({
                auditLogs: result.items,
                page: result.page,
                pageSize: result.pageSize,
                total: result.total,
                totalPages: result.totalPages
            });
        } catch (error) {
            next(error);
        }
    };

    private actorId(req: Request): number {
        if (!req.user) {
            throw new HttpError(401, "Authentication required.");
        }

        return req.user.id;
    }

    private context(req: Request): {
        requestId: string | null;
        ipAddress: string | null;
    } {
        return {
            requestId: req.requestId ?? null,
            ipAddress: req.ip?.slice(0, 64) ?? null
        };
    }

    private page(req: Request): number {
        return Number(this.query(req, "page") ?? 1);
    }

    private pageSize(req: Request): number {
        return Number(this.query(req, "pageSize") ?? 50);
    }

    private query(
        req: Request,
        key: string
    ): string | undefined {
        const value = req.query[key];

        return typeof value === "string"
            ? value.trim() || undefined
            : undefined;
    }

    private booleanQuery(
        req: Request,
        key: string
    ): boolean | undefined {
        const value = this.query(req, key);

        if (value === undefined) {
            return undefined;
        }

        return value === "true";
    }

    private numberQuery(
        req: Request,
        key: string
    ): number | undefined {
        const value = this.query(req, key);

        if (value === undefined) {
            return undefined;
        }

        return Number(value);
    }
}

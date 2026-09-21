import {
    NextFunction,
    Request,
    Response
} from "express";
import { hasLiveAdminAccess } from "../../Middleware/authMiddleware";
import { HttpError } from "../../Middleware/errorMiddleware";
import { ShippingService } from "../../Services/ShippingService";
import { customerShipmentView } from "../presenters/customerViews";

export class ShippingController {
    public constructor(
        private shippingService: ShippingService
    ) {}

    public trackingForOrder = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const isAdmin = await hasLiveAdminAccess(req);

            const shipments = await this.shippingService.getOrderTracking(
                Number(req.params.orderId),
                req.user.id,
                isAdmin
            );

            res.status(200).json({
                shipments: isAdmin
                    ? shipments
                    : shipments.map(customerShipmentView)
            });
        } catch (error) {
            next(error);
        }
    };

    public createForAdmin = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const idempotencyKey = this.idempotencyKey(req);

            const shipment = await this.shippingService.createShipment(
                Number(req.params.orderId),
                req.user.id,
                req.body,
                idempotencyKey
            );

            res.status(201).json(shipment);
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
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const idempotencyKey = this.idempotencyKey(req);

            const shipment = await this.shippingService.updateShipmentStatus(
                Number(req.params.shipmentId),
                req.user.id,
                req.body,
                idempotencyKey
            );

            res.status(200).json(shipment);
        } catch (error) {
            next(error);
        }
    };

    private idempotencyKey(req: Request): string {
        const value = req.headers["idempotency-key"];

        if (typeof value !== "string" || !value.trim()) {
            throw new HttpError(400, "Idempotency-Key header is required.");
        }

        return value.trim();
    }
}

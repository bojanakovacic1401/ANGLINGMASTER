import { Router } from "express";
import {
    requireAdmin,
    requireAuth
} from "../../Middleware/authMiddleware";
import { RefundController } from "../controllers/RefundController";

export function createRefundRoutes(
    controller: RefundController
): Router {
    const router = Router();

    router.use(requireAuth);

    router.get(
        "/orders/:orderId",
        controller.listForOrder
    );

    router.post(
        "/admin/orders/:orderId",
        requireAdmin,
        controller.create
    );

    router.post(
        "/admin/:refundId/retry",
        requireAdmin,
        controller.retry
    );

    router.post(
        "/admin/:refundId/confirm-manual",
        requireAdmin,
        controller.confirmManual
    );

    return router;
}

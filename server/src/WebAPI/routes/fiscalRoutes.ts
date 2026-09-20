import { Router } from "express";
import { requireAdmin, requireAuth } from "../../Middleware/authMiddleware";
import { FiscalController } from "../controllers/FiscalController";

export function createFiscalRoutes(controller: FiscalController): Router {
    const router = Router();

    router.use(requireAuth);

    router.get(
        "/orders/:orderId",
        controller.receiptsForOrder
    );

    router.post(
        "/admin/orders/:orderId/retry-sale",
        requireAdmin,
        controller.retrySaleForAdmin
    );

    router.post(
        "/admin/orders/:orderId/refunds/:refundId/retry",
        requireAdmin,
        controller.retryRefundForAdmin
    );

    router.post(
        "/admin/process",
        requireAdmin,
        controller.processQueueForAdmin
    );

    return router;
}

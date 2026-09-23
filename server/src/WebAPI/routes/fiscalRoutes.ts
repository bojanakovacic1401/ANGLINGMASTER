import { Router } from "express";
import {
    requireAdmin,
    requireAuth,
    requireAdminForAdminUser
} from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import { FiscalController } from "../controllers/FiscalController";
import {
    validateFiscalAdminOrderRequest,
    validateFiscalOrderIdRequest,
    validateFiscalProcessRequest,
    validateFiscalRefundRetryRequest
} from "../validation/requestSchemas";

export function createFiscalRoutes(
    controller: FiscalController
): Router {
    const router = Router();

    router.use(requireAuth, requireAdminForAdminUser);

    router.get(
        "/orders/:orderId",
        validateRequest(validateFiscalOrderIdRequest),
        controller.receiptsForOrder
    );

    router.post(
        "/admin/orders/:orderId/retry-sale",
        requireAdmin,
        validateRequest(validateFiscalAdminOrderRequest),
        controller.retrySaleForAdmin
    );

    router.post(
        "/admin/orders/:orderId/refunds/:refundId/retry",
        requireAdmin,
        validateRequest(validateFiscalRefundRetryRequest),
        controller.retryRefundForAdmin
    );

    router.post(
        "/admin/process",
        requireAdmin,
        validateRequest(validateFiscalProcessRequest),
        controller.processQueueForAdmin
    );

    return router;
}

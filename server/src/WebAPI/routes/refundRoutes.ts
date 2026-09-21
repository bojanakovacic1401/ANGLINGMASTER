import { Router } from "express";
import {
    requireAdmin,
    requireAuth
} from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import { RefundController } from "../controllers/RefundController";
import {
    validateAdminFinancialRefundRequest,
    validateConfirmManualRefundRequest,
    validateCreateRefundRequest,
    validateRefundOrderIdRequest
} from "../validation/requestSchemas";

export function createRefundRoutes(
    controller: RefundController
): Router {
    const router = Router();

    router.use(requireAuth);

    router.get(
        "/orders/:orderId",
        validateRequest(validateRefundOrderIdRequest),
        controller.listForOrder
    );

    router.post(
        "/admin/orders/:orderId",
        requireAdmin,
        validateRequest(validateCreateRefundRequest),
        controller.create
    );

    router.post(
        "/admin/:refundId/retry",
        requireAdmin,
        validateRequest(validateAdminFinancialRefundRequest),
        controller.retry
    );

    router.post(
        "/admin/:refundId/confirm-manual",
        requireAdmin,
        validateRequest(validateConfirmManualRefundRequest),
        controller.confirmManual
    );

    return router;
}

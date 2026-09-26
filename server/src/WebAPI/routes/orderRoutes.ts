import { Router, RequestHandler } from "express";
import { OrderController } from "../controllers/OrderController";
import {
    optionalAuth,
    requireAdmin,
    requireAuth,
    requireAdminForAdminUser
} from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import {
    validateAdminCashPaidRequest,
    validateAdminFinancialOrderRequest,
    validateCheckoutRequest,
    validateOrderIdRequest,
    validateOrderStatusRequest,
    validatePagination30Request,
    validatePagination50Request
} from "../validation/requestSchemas";

export function createOrderRoutes(
    controller: OrderController,
    checkoutLimiter?: RequestHandler,
    listLimiter?: RequestHandler
): Router {
    const router = Router();

    router.post(
        "/",
        optionalAuth,
        ...(checkoutLimiter ? [checkoutLimiter] : []),
        validateRequest(validateCheckoutRequest),
        controller.create
    );

    router.use(requireAuth, requireAdminForAdminUser);

    router.get(
        "/my",
        ...(listLimiter ? [listLimiter] : []),
        validateRequest(validatePagination30Request),
        controller.mine
    );

    router.get(
        "/admin/all",
        requireAdmin,
        ...(listLimiter ? [listLimiter] : []),
        validateRequest(validatePagination50Request),
        controller.allForAdmin
    );

    router.patch(
        "/admin/:id/status",
        requireAdmin,
        validateRequest(validateOrderStatusRequest),
        controller.updateStatusForAdmin
    );

    router.patch(
        "/admin/:id/confirm-cod",
        requireAdmin,
        validateRequest(validateOrderIdRequest),
        controller.confirmCodForAdmin
    );

    router.patch(
        "/admin/:id/cash-paid",
        requireAdmin,
        validateRequest(validateAdminCashPaidRequest),
        controller.markCashPaidForAdmin
    );

    router.patch(
        "/admin/:id/cancel",
        requireAdmin,
        validateRequest(validateAdminFinancialOrderRequest),
        controller.cancelForAdmin
    );

    router.get(
        "/:id",
        validateRequest(validateOrderIdRequest),
        controller.one
    );

    return router;
}

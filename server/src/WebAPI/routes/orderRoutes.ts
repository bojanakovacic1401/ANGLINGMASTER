import { Router } from "express";
import { OrderController } from "../controllers/OrderController";
import {
    requireAdmin,
    requireAuth
} from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import {
    validateCheckoutRequest,
    validateOrderIdRequest,
    validateOrderStatusRequest,
    validatePagination30Request,
    validatePagination50Request
} from "../validation/requestSchemas";

export function createOrderRoutes(
    controller: OrderController
): Router {
    const router = Router();

    router.use(requireAuth);

    router.post(
        "/",
        validateRequest(validateCheckoutRequest),
        controller.create
    );

    router.get(
        "/my",
        validateRequest(validatePagination30Request),
        controller.mine
    );

    router.get(
        "/admin/all",
        requireAdmin,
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
        "/admin/:id/cash-paid",
        requireAdmin,
        validateRequest(validateOrderIdRequest),
        controller.markCashPaidForAdmin
    );

    router.patch(
        "/admin/:id/cancel",
        requireAdmin,
        validateRequest(validateOrderIdRequest),
        controller.cancelForAdmin
    );

    router.get(
        "/:id",
        validateRequest(validateOrderIdRequest),
        controller.one
    );

    return router;
}

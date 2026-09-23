import { Router } from "express";
import {
    requireAdmin,
    requireAuth,
    requireAdminForAdminUser
} from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import { ShippingController } from "../controllers/ShippingController";
import {
    validateCreateShipmentRequest,
    validateShippingOrderIdRequest,
    validateUpdateShipmentStatusRequest
} from "../validation/requestSchemas";

export function createShippingRoutes(
    controller: ShippingController
): Router {
    const router = Router();

    router.use(requireAuth, requireAdminForAdminUser);

    router.get(
        "/orders/:orderId",
        validateRequest(validateShippingOrderIdRequest),
        controller.trackingForOrder
    );

    router.post(
        "/admin/orders/:orderId/shipments",
        requireAdmin,
        validateRequest(validateCreateShipmentRequest),
        controller.createForAdmin
    );

    router.patch(
        "/admin/shipments/:shipmentId/status",
        requireAdmin,
        validateRequest(validateUpdateShipmentStatusRequest),
        controller.updateStatusForAdmin
    );

    return router;
}

import { Router } from "express";
import {
    requireAdmin,
    requireAuth
} from "../../Middleware/authMiddleware";
import { createRateLimiter } from "../../Middleware/rateLimitMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import { AdminController } from "../controllers/AdminController";
import {
    validateAdminAuditListRequest,
    validateAdminOrderListRequest,
    validateAdminPaymentListRequest,
    validateAdminProductActiveRequest,
    validateAdminProductIdRequest,
    validateAdminProductListRequest,
    validateAdminRefundListRequest,
    validateAdminShipmentListRequest,
    validateAdminUserActiveRequest,
    validateAdminUserIdRequest,
    validateAdminUserListRequest,
    validateAdminUserRoleRequest,
    validateAdminUserSessionRevokeRequest
} from "../validation/requestSchemas";

export function createAdminRoutes(
    controller: AdminController
): Router {
    const router = Router();

    const sensitiveAdminLimiter = createRateLimiter(
        15 * 60 * 1000,
        30
    );

    router.use(requireAuth);
    router.use(requireAdmin);

    router.get(
        "/dashboard",
        controller.dashboard
    );

    router.get(
        "/users",
        validateRequest(validateAdminUserListRequest),
        controller.users
    );

    router.get(
        "/users/:userId",
        validateRequest(validateAdminUserIdRequest),
        controller.user
    );

    router.patch(
        "/users/:userId/active",
        sensitiveAdminLimiter,
        validateRequest(validateAdminUserActiveRequest),
        controller.setUserActive
    );

    router.patch(
        "/users/:userId/role",
        sensitiveAdminLimiter,
        validateRequest(validateAdminUserRoleRequest),
        controller.setUserRole
    );

    router.post(
        "/users/:userId/revoke-sessions",
        sensitiveAdminLimiter,
        validateRequest(validateAdminUserSessionRevokeRequest),
        controller.revokeUserSessions
    );

    router.get(
        "/products",
        validateRequest(validateAdminProductListRequest),
        controller.products
    );

    router.get(
        "/products/:productId",
        validateRequest(validateAdminProductIdRequest),
        controller.product
    );

    router.get(
        "/products/:productId/images",
        validateRequest(validateAdminProductIdRequest),
        controller.productImages
    );

    router.patch(
        "/products/:productId/active",
        validateRequest(validateAdminProductActiveRequest),
        controller.setProductActive
    );

    router.get(
        "/orders",
        validateRequest(validateAdminOrderListRequest),
        controller.orders
    );

    router.get(
        "/payments",
        validateRequest(validateAdminPaymentListRequest),
        controller.payments
    );

    router.get(
        "/refunds",
        validateRequest(validateAdminRefundListRequest),
        controller.refunds
    );

    router.get(
        "/shipments",
        validateRequest(validateAdminShipmentListRequest),
        controller.shipments
    );

    router.get(
        "/audit-logs",
        validateRequest(validateAdminAuditListRequest),
        controller.auditLogs
    );

    return router;
}

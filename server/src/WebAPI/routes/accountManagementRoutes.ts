import { Router } from "express";
import { AccountManagementController } from "../controllers/AccountManagementController";
import { requireAuth } from "../../Middleware/authMiddleware";
import { createRateLimiter } from "../../Middleware/rateLimitMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import {
    validateAccountDeactivateRequest,
    validateAccountEmailChangeRequest,
    validateAccountPasswordChangeRequest,
    validateAccountProfileUpdateRequest,
    validateAccountSessionIdRequest,
    validateTokenBodyRequest
} from "../validation/requestSchemas";

export function createAccountManagementRoutes(
    controller: AccountManagementController
): Router {
    const router = Router();

    const sensitiveLimiter = createRateLimiter(
        15 * 60 * 1000,
        20
    );

    router.post(
        "/email/change/confirm",
        sensitiveLimiter,
        validateRequest(validateTokenBodyRequest),
        controller.confirmEmailChange
    );

    router.get(
        "/profile",
        requireAuth,
        controller.profile
    );

    router.patch(
        "/profile",
        requireAuth,
        validateRequest(validateAccountProfileUpdateRequest),
        controller.updateProfile
    );

    router.post(
        "/email/change",
        requireAuth,
        sensitiveLimiter,
        validateRequest(validateAccountEmailChangeRequest),
        controller.requestEmailChange
    );

    router.post(
        "/password/change",
        requireAuth,
        sensitiveLimiter,
        validateRequest(validateAccountPasswordChangeRequest),
        controller.changePassword
    );

    router.get(
        "/sessions",
        requireAuth,
        controller.sessions
    );

    router.delete(
        "/sessions/:sessionId",
        requireAuth,
        validateRequest(validateAccountSessionIdRequest),
        controller.revokeSession
    );

    router.delete(
        "/sessions",
        requireAuth,
        controller.logoutAll
    );

    router.post(
        "/deactivate",
        requireAuth,
        sensitiveLimiter,
        validateRequest(validateAccountDeactivateRequest),
        controller.deactivate
    );

    return router;
}

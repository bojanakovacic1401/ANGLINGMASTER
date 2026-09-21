import { Router } from "express";
import { AccountSecurityController } from "../controllers/AccountSecurityController";
import { requireAuth } from "../../Middleware/authMiddleware";
import { createRateLimiter } from "../../Middleware/rateLimitMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import {
    validateEmailBodyRequest,
    validateMfaConfirmRequest,
    validateMfaProtectedRequest,
    validatePasswordOnlyRequest,
    validateResetPasswordRequest,
    validateTokenBodyRequest
} from "../validation/requestSchemas";

export function createAccountSecurityRoutes(
    controller: AccountSecurityController
): Router {
    const router = Router();

    const recoveryLimiter = createRateLimiter(
        15 * 60 * 1000,
        10
    );

    const mfaLimiter = createRateLimiter(
        10 * 60 * 1000,
        20
    );

    router.post(
        "/email/verify",
        recoveryLimiter,
        validateRequest(validateTokenBodyRequest),
        controller.verifyEmail
    );

    router.post(
        "/email/resend",
        recoveryLimiter,
        validateRequest(validateEmailBodyRequest),
        controller.resendVerification
    );

    router.post(
        "/password/forgot",
        recoveryLimiter,
        validateRequest(validateEmailBodyRequest),
        controller.forgotPassword
    );

    router.post(
        "/password/reset",
        recoveryLimiter,
        validateRequest(validateResetPasswordRequest),
        controller.resetPassword
    );

    router.post(
        "/mfa/setup",
        requireAuth,
        mfaLimiter,
        validateRequest(validatePasswordOnlyRequest),
        controller.beginMfa
    );

    router.post(
        "/mfa/confirm",
        requireAuth,
        mfaLimiter,
        validateRequest(validateMfaConfirmRequest),
        controller.confirmMfa
    );

    router.post(
        "/mfa/recovery-codes",
        requireAuth,
        mfaLimiter,
        validateRequest(validateMfaProtectedRequest),
        controller.regenerateRecoveryCodes
    );

    router.post(
        "/mfa/disable",
        requireAuth,
        mfaLimiter,
        validateRequest(validateMfaProtectedRequest),
        controller.disableMfa
    );

    return router;
}

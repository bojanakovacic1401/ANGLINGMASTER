import { Router } from "express";
import { AccountSecurityController } from "../controllers/AccountSecurityController";
import { requireAuth } from "../../Middleware/authMiddleware";
import { createRateLimiter } from "../../Middleware/rateLimitMiddleware";

export function createAccountSecurityRoutes(
    controller: AccountSecurityController
): Router {
    const router = Router();

    // Public account-recovery routes. Keep limits tighter than the general API.
    const recoveryLimiter = createRateLimiter(
        15 * 60 * 1000,
        10
    );

    // Authenticated MFA actions can be retried a few times but should not be
    // brute-forced indefinitely.
    const mfaLimiter = createRateLimiter(
        10 * 60 * 1000,
        20
    );

    router.post(
        "/email/verify",
        recoveryLimiter,
        controller.verifyEmail
    );

    router.post(
        "/email/resend",
        recoveryLimiter,
        controller.resendVerification
    );

    router.post(
        "/password/forgot",
        recoveryLimiter,
        controller.forgotPassword
    );

    router.post(
        "/password/reset",
        recoveryLimiter,
        controller.resetPassword
    );

    router.post(
        "/mfa/setup",
        requireAuth,
        mfaLimiter,
        controller.beginMfa
    );

    router.post(
        "/mfa/confirm",
        requireAuth,
        mfaLimiter,
        controller.confirmMfa
    );

    router.post(
        "/mfa/recovery-codes",
        requireAuth,
        mfaLimiter,
        controller.regenerateRecoveryCodes
    );

    router.post(
        "/mfa/disable",
        requireAuth,
        mfaLimiter,
        controller.disableMfa
    );

    return router;
}

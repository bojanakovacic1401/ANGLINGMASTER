import {
    RequestHandler,
    Router
} from "express";
import { AuthController } from "../controllers/AuthController";
import { requireAuth } from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import {
    validateLoginRequest,
    validateRegisterRequest
} from "../validation/requestSchemas";

export function createAuthRoutes(
    controller: AuthController,
    loginAccountLimiter?: RequestHandler
): Router {
    const router = Router();

    router.post(
        "/register",
        validateRequest(validateRegisterRequest),
        controller.register
    );

    router.post(
        "/login",
        ...(loginAccountLimiter
            ? [loginAccountLimiter]
            : []),
        validateRequest(validateLoginRequest),
        controller.login
    );

    router.post(
        "/refresh",
        controller.refresh
    );

    router.post(
        "/logout",
        controller.logout
    );

    router.get(
        "/me",
        requireAuth,
        controller.me
    );

    return router;
}

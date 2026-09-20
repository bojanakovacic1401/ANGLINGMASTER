import { Router } from "express";
import { AuthController } from "../controllers/AuthController";
import { requireAuth } from "../../Middleware/authMiddleware";

export function createAuthRoutes(controller: AuthController): Router {
    const router = Router();

    router.post("/register", controller.register);
    router.post("/login", controller.login);
    router.post("/refresh", controller.refresh);
    router.post("/logout", controller.logout);
    router.get("/me", requireAuth, controller.me);

    return router;
}

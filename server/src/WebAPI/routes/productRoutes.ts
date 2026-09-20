import { Router } from "express";
import { ProductController } from "../controllers/ProductController";
import { requireAdmin, requireAuth } from "../../Middleware/authMiddleware";

export function createProductRoutes(controller: ProductController): Router {
    const router = Router();

    router.get("/", controller.list);
    router.get("/search", controller.search);
    router.get("/category/:category", controller.byCategory);
    router.get("/:id", controller.getById);

    router.post("/", requireAuth, requireAdmin, controller.create);
    router.patch("/:id", requireAuth, requireAdmin, controller.updateDetails);
    router.patch("/:id/stock", requireAuth, requireAdmin, controller.updateStock);
    router.delete("/:id", requireAuth, requireAdmin, controller.deactivate);

    return router;
}

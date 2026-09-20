import { Router } from "express";
import { OrderController } from "../controllers/OrderController";
import { requireAdmin, requireAuth } from "../../Middleware/authMiddleware";

export function createOrderRoutes(controller: OrderController): Router {
    const router = Router();

    router.use(requireAuth);

    router.post("/", controller.create);
    router.get("/my", controller.mine);
    router.get("/admin/all", requireAdmin, controller.allForAdmin);
    router.patch("/admin/:id/status", requireAdmin, controller.updateStatusForAdmin);
    router.patch("/admin/:id/cash-paid", requireAdmin, controller.markCashPaidForAdmin);
    router.patch("/admin/:id/cancel", requireAdmin, controller.cancelForAdmin);
    router.get("/:id", controller.one);

    return router;
}

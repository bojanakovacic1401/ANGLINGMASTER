import { Router } from "express";
import { requireAdmin, requireAuth } from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import { ReconciliationController } from "../controllers/ReconciliationController";
import {
    validateReconciliationJobRequest,
    validateReconciliationListRequest
} from "../validation/requestSchemas";

export function createReconciliationRoutes(
    controller: ReconciliationController
): Router {
    const router = Router();

    router.use(requireAuth, requireAdmin);

    router.get(
        "/",
        validateRequest(validateReconciliationListRequest),
        controller.list
    );

    router.post(
        "/:jobId/refund",
        validateRequest(validateReconciliationJobRequest),
        controller.startRefund
    );

    return router;
}

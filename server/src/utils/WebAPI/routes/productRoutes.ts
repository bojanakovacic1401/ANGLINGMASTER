import { Router } from "express";
import { ProductController } from "../controllers/ProductController";
import { ProductImageController } from "../controllers/ProductImageController";
import {
    requireAdmin,
    requireAuth
} from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import {
    validateCategoryParamRequest,
    validateCreateProductRequest,
    validateFinalizeImageRequest,
    validateImageMetadataRequest,
    validatePagination30Request,
    validateProductIdRequest,
    validateProductImageIdsRequest,
    validateProductSearchRequest,
    validateUpdateProductRequest,
    validateUpdateStockRequest,
    validateUploadIntentRequest
} from "../validation/requestSchemas";

export function createProductRoutes(
    controller: ProductController,
    imageController: ProductImageController
): Router {
    const router = Router();

    router.get(
        "/",
        validateRequest(validatePagination30Request),
        controller.list
    );

    router.get(
        "/search",
        validateRequest(validateProductSearchRequest),
        controller.search
    );

    router.get(
        "/category/:category",
        validateRequest(validateCategoryParamRequest),
        controller.byCategory
    );

    router.get(
        "/:id/images",
        validateRequest(validateProductIdRequest),
        imageController.list
    );

    router.post(
        "/:id/images/upload-intent",
        requireAuth,
        requireAdmin,
        validateRequest(validateUploadIntentRequest),
        imageController.createUploadIntent
    );

    router.post(
        "/:id/images/finalize",
        requireAuth,
        requireAdmin,
        validateRequest(validateFinalizeImageRequest),
        imageController.finalizeUpload
    );

    router.patch(
        "/:id/images/:imageId",
        requireAuth,
        requireAdmin,
        validateRequest(validateImageMetadataRequest),
        imageController.updateMetadata
    );

    router.delete(
        "/:id/images/:imageId",
        requireAuth,
        requireAdmin,
        validateRequest(validateProductImageIdsRequest),
        imageController.remove
    );

    router.get(
        "/:id",
        validateRequest(validateProductIdRequest),
        controller.getById
    );

    router.post(
        "/",
        requireAuth,
        requireAdmin,
        validateRequest(validateCreateProductRequest),
        controller.create
    );

    router.patch(
        "/:id",
        requireAuth,
        requireAdmin,
        validateRequest(validateUpdateProductRequest),
        controller.updateDetails
    );

    router.patch(
        "/:id/stock",
        requireAuth,
        requireAdmin,
        validateRequest(validateUpdateStockRequest),
        controller.updateStock
    );

    router.delete(
        "/:id",
        requireAuth,
        requireAdmin,
        validateRequest(validateProductIdRequest),
        controller.deactivate
    );

    return router;
}

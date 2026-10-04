import { RequestHandler, Router } from "express";
import { ProductController } from "../controllers/ProductController";
import { ProductImageController } from "../controllers/ProductImageController";
import {
    optionalAuth,
    requireAdmin,
    requireAuth
} from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import {
    validateCategoryParamRequest,
    validateCreateProductRequest,
    validateCreateProductVariantRequest,
    validateFinalizeImageRequest,
    validateImageMetadataRequest,
    validatePagination30Request,
    validateProductIdRequest,
    validateProductImageIdsRequest,
    validateProductCategoriesRequest,
    validateProductVariantIdsRequest,
    validateProductSearchRequest,
    validateUpdateProductRequest,
    validateUpdateProductVariantRequest,
    validateUpdateStockRequest,
    validateUploadIntentRequest
} from "../validation/requestSchemas";

export function createProductRoutes(
    controller: ProductController,
    imageController: ProductImageController,
    listSearchLimiter?: RequestHandler
): Router {
    const router = Router();

    router.get(
        "/",
        ...(listSearchLimiter ? [listSearchLimiter] : []),
        validateRequest(validatePagination30Request),
        optionalAuth,
        controller.list
    );

    router.get(
        "/search",
        ...(listSearchLimiter ? [listSearchLimiter] : []),
        validateRequest(validateProductSearchRequest),
        optionalAuth,
        controller.search
    );

    router.get(
        "/category/:category",
        ...(listSearchLimiter ? [listSearchLimiter] : []),
        validateRequest(validateCategoryParamRequest),
        optionalAuth,
        controller.byCategory
    );

    router.get(
        "/images/batch",
        imageController.listBatch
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

    router.get("/subcategories", ...(listSearchLimiter ? [listSearchLimiter] : []), controller.listSubcategories);

    router.get(
        "/:id",
        validateRequest(validateProductIdRequest),
        optionalAuth,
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

    router.put(
        "/:id/categories",
        requireAuth,
        requireAdmin,
        validateRequest(validateProductCategoriesRequest),
        controller.setCategories
    );

    router.post(
        "/:id/variants",
        requireAuth,
        requireAdmin,
        validateRequest(validateCreateProductVariantRequest),
        controller.createVariant
    );

    router.patch(
        "/:id/variants/:variantId",
        requireAuth,
        requireAdmin,
        validateRequest(validateUpdateProductVariantRequest),
        controller.updateVariant
    );

    router.delete(
        "/:id/variants/:variantId",
        requireAuth,
        requireAdmin,
        validateRequest(validateProductVariantIdsRequest),
        controller.deactivateVariant
    );


    router.delete(
        "/:id/permanent",
        requireAuth,
        requireAdmin,
        validateRequest(validateProductIdRequest),
        controller.removePermanently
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

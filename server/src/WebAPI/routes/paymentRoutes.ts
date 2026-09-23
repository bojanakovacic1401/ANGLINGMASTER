import {
    Router,
    urlencoded
} from "express";
import { requireAuth, requireAdminForAdminUser } from "../../Middleware/authMiddleware";
import { validateRequest } from "../../Middleware/validateRequest";
import { PaymentController } from "../controllers/PaymentController";
import {
    validateMockCheckoutRequest,
    validateMockCompleteRequest,
    validatePaymentCheckoutRequest,
    validatePaymentOrderIdRequest
} from "../validation/requestSchemas";

export function createPaymentRoutes(
    controller: PaymentController
): Router {
    const router = Router();

    // OTP/Fiserv browser returns are intentionally not validated against a
    // strict field allow-list because the provider owns this payload. These
    // endpoints are UX-only and never mark a payment as paid.
    router.post(
        "/otp/return/success",
        urlencoded({ extended: false, limit: "50kb" }),
        controller.otpReturnSuccess
    );

    router.post(
        "/otp/return/failure",
        urlencoded({ extended: false, limit: "50kb" }),
        controller.otpReturnFailure
    );

    router.get(
        "/mock/checkout",
        validateRequest(validateMockCheckoutRequest),
        controller.mockCheckout
    );

    router.post(
        "/mock/complete",
        urlencoded({ extended: false, limit: "10kb" }),
        validateRequest(validateMockCompleteRequest),
        controller.mockComplete
    );

    router.use(requireAuth, requireAdminForAdminUser);

    router.post(
        "/orders/:orderId/checkout",
        validateRequest(validatePaymentCheckoutRequest),
        controller.startCheckout
    );

    router.get(
        "/orders/:orderId",
        validateRequest(validatePaymentOrderIdRequest),
        controller.getForOrder
    );

    return router;
}

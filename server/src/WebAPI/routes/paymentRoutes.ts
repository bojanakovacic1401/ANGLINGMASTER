import {
    Router,
    urlencoded
} from "express";
import { requireAuth } from "../../Middleware/authMiddleware";
import { PaymentController } from "../controllers/PaymentController";

export function createPaymentRoutes(
    controller: PaymentController
): Router {
    const router = Router();

    // Browser return endpoints from OTP/Fiserv. These are deliberately public
    // and are NOT trusted as payment confirmation.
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

    // Development-only mock checkout endpoints.
    router.get(
        "/mock/checkout",
        controller.mockCheckout
    );

    router.post(
        "/mock/complete",
        urlencoded({ extended: false, limit: "10kb" }),
        controller.mockComplete
    );

    router.use(requireAuth);

    router.post(
        "/orders/:orderId/checkout",
        controller.startCheckout
    );

    router.get(
        "/orders/:orderId",
        controller.getForOrder
    );

    return router;
}

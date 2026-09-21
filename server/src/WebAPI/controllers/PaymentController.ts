import {
    NextFunction,
    Request,
    Response
} from "express";
import { hasLiveAdminAccess } from "../../Middleware/authMiddleware";
import { HttpError } from "../../Middleware/errorMiddleware";
import { PaymentService } from "../../Services/PaymentService";
import { env } from "../../config/env";
import { customerPaymentView } from "../presenters/customerViews";

const MOCK_PAYMENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,180}$/;
const OTP_REFERENCE_PATTERN = /^[A-Za-z0-9-]{1,78}$/;

export class PaymentController {
    public constructor(
        private paymentService: PaymentService
    ) {}

    public startCheckout = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const orderId = this.paramNumber(
                req.params.orderId,
                "order id"
            );

            const rawIdempotencyKey =
                req.headers["idempotency-key"];

            const idempotencyKey = Array.isArray(rawIdempotencyKey)
                ? rawIdempotencyKey[0]
                : rawIdempotencyKey;

            if (!idempotencyKey) {
                throw new HttpError(
                    400,
                    "Idempotency-Key header is required."
                );
            }

            const isAdmin = await hasLiveAdminAccess(req);

            const result = await this.paymentService.startCheckout(
                req.user.id,
                orderId,
                idempotencyKey,
                isAdmin
            );

            res.status(200).json({
                payment: isAdmin
                    ? result.payment
                    : customerPaymentView(result.payment),
                checkout: result.checkout
            });
        } catch (error) {
            next(error);
        }
    };

    public getForOrder = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const orderId = this.paramNumber(
                req.params.orderId,
                "order id"
            );

            const isAdmin = await hasLiveAdminAccess(req);

            const payment = await this.paymentService.getPaymentForOrder(
                req.user.id,
                orderId,
                isAdmin
            );

            res.status(200).json({
                payment: isAdmin
                    ? payment
                    : customerPaymentView(payment)
            });
        } catch (error) {
            next(error);
        }
    };

    public webhook = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!Buffer.isBuffer(req.body)) {
                throw new HttpError(
                    400,
                    "Payment webhook requires a raw request body."
                );
            }

            const result = await this.paymentService.handleWebhook(
                req.body,
                req.headers
            );

            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    };

    public otpReturnSuccess = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            this.redirectOtpBrowserReturn(req, res, "success");
        } catch (error) {
            next(error);
        }
    };

    public otpReturnFailure = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            this.redirectOtpBrowserReturn(req, res, "failure");
        } catch (error) {
            next(error);
        }
    };

    public mockCheckout = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!this.paymentService.isMockGateway()) {
                throw new HttpError(404, "Not found.");
            }

            const paymentValue = req.query.payment;
            const providerPaymentId = Array.isArray(paymentValue)
                ? paymentValue[0]
                : paymentValue;

            if (
                typeof providerPaymentId !== "string" ||
                !MOCK_PAYMENT_ID_PATTERN.test(providerPaymentId)
            ) {
                throw new HttpError(400, "Invalid mock payment id.");
            }

            res
                .status(200)
                .type("html")
                .send(this.mockCheckoutHtml(providerPaymentId));
        } catch (error) {
            next(error);
        }
    };

    public mockComplete = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!this.paymentService.isMockGateway()) {
                throw new HttpError(404, "Not found.");
            }

            const providerPaymentId = String(
                req.body.payment ?? ""
            );

            const status = String(
                req.body.status ?? ""
            );

            if (!MOCK_PAYMENT_ID_PATTERN.test(providerPaymentId)) {
                throw new HttpError(400, "Invalid mock payment id.");
            }

            if (status !== "paid" && status !== "failed") {
                throw new HttpError(400, "Invalid mock payment status.");
            }

            const result = await this.paymentService.simulateMockWebhook(
                providerPaymentId,
                status
            );

            res
                .status(200)
                .type("html")
                .send(`
                    <!doctype html>
                    <html lang="en">
                    <head>
                        <meta charset="utf-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1">
                        <title>Mock payment result</title>
                    </head>
                    <body>
                        <main>
                            <h1>Mock payment processed</h1>
                            <p>Outcome: ${this.escapeHtml(result.outcome)}</p>
                            <p>Order ID: ${result.orderId ?? "unknown"}</p>
                        </main>
                    </body>
                    </html>
                `);
        } catch (error) {
            next(error);
        }
    };

    private redirectOtpBrowserReturn(
        req: Request,
        res: Response,
        result: "success" | "failure"
    ): void {
        const rawReference =
            typeof req.body?.oid === "string"
                ? req.body.oid
                : typeof req.query.oid === "string"
                    ? req.query.oid
                    : "";

        const reference = OTP_REFERENCE_PATTERN.test(rawReference)
            ? rawReference
            : "";

        const target = new URL(
            "/payment/result",
            env.CLIENT_ORIGIN
        );

        target.searchParams.set("gatewayReturn", result);

        if (reference) {
            target.searchParams.set("reference", reference);
        }

        // This redirect is UX only. The browser return never marks an order
        // paid; only the verified server-to-server notification can do that.
        res.redirect(303, target.toString());
    }

    private paramNumber(
        raw: string | string[] | undefined,
        label: string
    ): number {
        if (!raw || Array.isArray(raw)) {
            throw new HttpError(400, `Invalid ${label}.`);
        }

        const value = Number(raw);

        if (!Number.isInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${label}.`);
        }

        return value;
    }

    private mockCheckoutHtml(providerPaymentId: string): string {
        const escaped = this.escapeHtml(providerPaymentId);

        return `
            <!doctype html>
            <html lang="en">
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>AnglingMaster mock payment</title>
            </head>
            <body>
                <main>
                    <h1>AnglingMaster mock payment</h1>
                    <p>This page exists only in development.</p>
                    <p>Payment: ${escaped}</p>

                    <form method="post" action="/api/payments/mock/complete">
                        <input type="hidden" name="payment" value="${escaped}">
                        <input type="hidden" name="status" value="paid">
                        <button type="submit">Simulate successful payment</button>
                    </form>

                    <form method="post" action="/api/payments/mock/complete">
                        <input type="hidden" name="payment" value="${escaped}">
                        <input type="hidden" name="status" value="failed">
                        <button type="submit">Simulate failed payment</button>
                    </form>
                </main>
            </body>
            </html>
        `;
    }

    private escapeHtml(value: string): string {
        return value
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }
}

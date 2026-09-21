import express, {
    NextFunction,
    Request,
    Response
} from "express";

import { db } from "./config/db";
import { env } from "./config/env";

import { UserRepository } from "./Database/repositories/UserRepository";
import { AuthSessionRepository } from "./Database/repositories/AuthSessionRepository";
import { AccountTokenRepository } from "./Database/repositories/AccountTokenRepository";
import { ProductRepository } from "./Database/repositories/ProductRepository";
import { ProductImageRepository } from "./Database/repositories/ProductImageRepository";
import { OrderRepository } from "./Database/repositories/OrderRepository";
import { OrderItemRepository } from "./Database/repositories/OrderItemRepository";
import { PaymentRepository } from "./Database/repositories/PaymentRepository";
import { FiscalReceiptRepository } from "./Database/repositories/FiscalReceiptRepository";
import { EmailOutboxRepository } from "./Database/repositories/EmailOutboxRepository";
import { RefundRepository } from "./Database/repositories/RefundRepository";
import { AuditRepository } from "./Database/repositories/AuditRepository";

import { UserService } from "./Services/UserService";
import { AccountService } from "./Services/AccountService";
import { MfaService } from "./Services/MfaService";
import { EmailService } from "./Services/EmailService";
import { ProductService } from "./Services/ProductService";
import { ProductImageService } from "./Services/ProductImageService";
import { OrderService } from "./Services/OrderService";
import { PaymentService } from "./Services/PaymentService";
import { FiscalService } from "./Services/FiscalService";
import { EmailWorker } from "./Services/EmailWorker";
import { RefundService } from "./Services/RefundService";

import { createEmailProvider } from "./Integrations/email/createEmailProvider";
import { createPaymentGateway } from "./Integrations/payment/createPaymentGateway";
import { createFiscalProvider } from "./Integrations/fiscal/createFiscalProvider";
import { createStorageProvider } from "./Integrations/storage/createStorageProvider";

import { AuthController } from "./WebAPI/controllers/AuthController";
import { ProductController } from "./WebAPI/controllers/ProductController";
import { ProductImageController } from "./WebAPI/controllers/ProductImageController";
import { OrderController } from "./WebAPI/controllers/OrderController";
import { PaymentController } from "./WebAPI/controllers/PaymentController";
import { FiscalController } from "./WebAPI/controllers/FiscalController";
import { AccountSecurityController } from "./WebAPI/controllers/AccountSecurityController";
import { RefundController } from "./WebAPI/controllers/RefundController";

import { createAuthRoutes } from "./WebAPI/routes/authRoutes";
import { createProductRoutes } from "./WebAPI/routes/productRoutes";
import { createOrderRoutes } from "./WebAPI/routes/orderRoutes";
import { createPaymentRoutes } from "./WebAPI/routes/paymentRoutes";
import { createFiscalRoutes } from "./WebAPI/routes/fiscalRoutes";
import { createAccountSecurityRoutes } from "./WebAPI/routes/accountSecurityRoutes";
import { createRefundRoutes } from "./WebAPI/routes/refundRoutes";

import { createRateLimiter } from "./Middleware/rateLimitMiddleware";
import {
    errorHandler,
    notFoundHandler
} from "./Middleware/errorMiddleware";

const app = express();

if (env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

app.disable("x-powered-by");

// ==========================
// REPOSITORIES
// ==========================

const userRepository =
    new UserRepository(db);

const authSessionRepository =
    new AuthSessionRepository(db);

const accountTokenRepository =
    new AccountTokenRepository(db);

const productRepository =
    new ProductRepository(db);

const productImageRepository =
    new ProductImageRepository(db);

const orderRepository =
    new OrderRepository(db);

const orderItemRepository =
    new OrderItemRepository(db);

const paymentRepository =
    new PaymentRepository(db);

const fiscalReceiptRepository =
    new FiscalReceiptRepository(db);

const emailOutboxRepository =
    new EmailOutboxRepository(db);

const refundRepository =
    new RefundRepository(db);

const auditRepository =
    new AuditRepository(db);

// ==========================
// INTEGRATIONS
// ==========================

const emailProvider =
    createEmailProvider();

const paymentGateway =
    createPaymentGateway();

const fiscalProvider =
    createFiscalProvider();

const storageProvider =
    createStorageProvider();

// ==========================
// SERVICES
// ==========================

const emailService =
    new EmailService(emailOutboxRepository);

const emailWorker =
    new EmailWorker(
        emailOutboxRepository,
        emailProvider
    );

const mfaService =
    new MfaService(userRepository);

const accountService =
    new AccountService(
        userRepository,
        authSessionRepository,
        accountTokenRepository,
        emailService,
        mfaService
    );

const userService =
    new UserService(
        userRepository,
        authSessionRepository,
        mfaService,
        accountService
    );

const productService =
    new ProductService(productRepository);

const productImageService =
    new ProductImageService(
        productRepository,
        productImageRepository,
        storageProvider
    );

const orderService =
    new OrderService(
        db,
        orderRepository,
        orderItemRepository,
        emailService
    );

const paymentService =
    new PaymentService(
        db,
        paymentRepository,
        orderRepository,
        paymentGateway,
        emailService
    );

const fiscalService =
    new FiscalService(
        db,
        fiscalReceiptRepository,
        orderRepository,
        orderItemRepository,
        fiscalProvider,
        emailService
    );

const refundService =
    new RefundService(
        db,
        refundRepository,
        paymentRepository,
        orderRepository,
        paymentGateway,
        emailService,
        auditRepository
    );

// ==========================
// CONTROLLERS
// ==========================

const authController =
    new AuthController(userService);

const productController =
    new ProductController(productService);

const productImageController =
    new ProductImageController(productImageService);

const orderController =
    new OrderController(orderService);

const paymentController =
    new PaymentController(paymentService);

const fiscalController =
    new FiscalController(fiscalService);

const accountSecurityController =
    new AccountSecurityController(accountService);

const refundController =
    new RefundController(refundService);

// ==========================
// RATE LIMITERS
// ==========================

const authLimiter =
    createRateLimiter(
        15 * 60 * 1000,
        30
    );

const paymentLimiter =
    createRateLimiter(
        15 * 60 * 1000,
        120
    );

const paymentWebhookLimiter =
    createRateLimiter(
        60 * 1000,
        120
    );

// ==========================
// SECURITY HEADERS
// ==========================

app.use(
    (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        res.setHeader(
            "X-Content-Type-Options",
            "nosniff"
        );

        res.setHeader(
            "X-Frame-Options",
            "DENY"
        );

        res.setHeader(
            "Referrer-Policy",
            "no-referrer"
        );

        res.setHeader(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=()"
        );

        if (env.NODE_ENV === "production") {
            res.setHeader(
                "Strict-Transport-Security",
                "max-age=31536000; includeSubDomains"
            );
        }

        next();
    }
);

// ==========================
// CORS
// ==========================

app.use(
    (
        req: Request,
        res: Response,
        next: NextFunction
    ) => {
        const origin = req.headers.origin;

        if (origin === env.CLIENT_ORIGIN) {
            res.setHeader(
                "Access-Control-Allow-Origin",
                origin
            );

            res.setHeader(
                "Vary",
                "Origin"
            );

            res.setHeader(
                "Access-Control-Allow-Credentials",
                "true"
            );

            res.setHeader(
                "Access-Control-Allow-Headers",
                "Content-Type, Authorization, Idempotency-Key"
            );

            res.setHeader(
                "Access-Control-Allow-Methods",
                "GET, POST, PATCH, DELETE, OPTIONS"
            );
        }

        if (req.method === "OPTIONS") {
            res.sendStatus(204);
            return;
        }

        next();
    }
);

// ==========================
// PAYMENT WEBHOOK
// ==========================

// IMPORTANT: this route MUST be registered before express.json().
// OTP/Fiserv sends application/x-www-form-urlencoded notifications, while the
// local mock gateway sends JSON. We preserve the exact raw bytes for signature
// verification in both cases.
app.post(
    "/api/payments/webhook",
    paymentWebhookLimiter,
    express.raw({
        type: [
            "application/json",
            "application/x-www-form-urlencoded"
        ],
        limit: "100kb"
    }),
    paymentController.webhook
);

// Normal API JSON parsing starts only after the raw webhook route.
app.use(
    express.json({
        limit: "100kb"
    })
);

// ==========================
// HEALTH CHECK
// ==========================

app.get(
    "/api/health",
    async (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            await db.query("SELECT 1");

            res.status(200).json({
                status: "ok",
                paymentProvider: paymentGateway.name,
                fiscalProvider: fiscalProvider.name,
                emailProvider: emailProvider.name,
                storageProvider: storageProvider.name
            });
        } catch (error) {
            next(error);
        }
    }
);

// ==========================
// ROUTES
// ==========================

app.use(
    "/api/auth",
    authLimiter,
    createAuthRoutes(authController)
);

app.use(
    "/api/account",
    createAccountSecurityRoutes(accountSecurityController)
);

app.use(
    "/api/products",
    createProductRoutes(
        productController,
        productImageController
    )
);

app.use(
    "/api/orders",
    createOrderRoutes(orderController)
);

app.use(
    "/api/payments",
    paymentLimiter,
    createPaymentRoutes(paymentController)
);

app.use(
    "/api/fiscal",
    createFiscalRoutes(fiscalController)
);

app.use(
    "/api/refunds",
    paymentLimiter,
    createRefundRoutes(refundController)
);

// ==========================
// ERRORS
// ==========================

app.use(notFoundHandler);
app.use(errorHandler);

// ==========================
// SERVER
// ==========================

const server = app.listen(
    env.PORT,
    () => {
        console.log(
            `AnglingMaster API listening on port ${env.PORT}`
        );

        console.log(
            `Payment provider: ${paymentGateway.name}`
        );

        console.log(
            `Fiscal provider: ${fiscalProvider.name}`
        );

        console.log(
            `Email provider: ${emailProvider.name}`
        );

        console.log(
            `Storage provider: ${storageProvider.name}`
        );
    }
);

// ==========================
// ORDER RESERVATION CLEANUP
// ==========================

let reservationCleanupRunning = false;

async function runReservationCleanup(): Promise<void> {
    if (reservationCleanupRunning) {
        return;
    }

    reservationCleanupRunning = true;

    try {
        const released =
            await orderService.releaseExpiredCardReservations(
                env.RESERVATION_CLEANUP_BATCH_SIZE
            );

        if (released > 0) {
            console.log(
                `Released ${released} expired stock reservation(s).`
            );
        }
    } catch (error) {
        console.error(
            "Reservation cleanup failed",
            error
        );
    } finally {
        reservationCleanupRunning = false;
    }
}

void runReservationCleanup();

const reservationCleanupTimer =
    setInterval(
        () => void runReservationCleanup(),
        env.RESERVATION_CLEANUP_INTERVAL_SECONDS * 1000
    );

reservationCleanupTimer.unref();

// ==========================
// FISCAL JOB WORKER
// ==========================

const fiscalWorkerTimer =
    setInterval(() => {
        void fiscalService
            .processPendingJobs(10)
            .catch((error) => {
                console.error(
                    "Fiscal worker failed",
                    error
                );
            });
    }, 15_000);

fiscalWorkerTimer.unref();

// ==========================
// EMAIL OUTBOX WORKER
// ==========================

const emailWorkerTimer =
    setInterval(() => {
        void emailWorker
            .processPending(20)
            .catch((error) => {
                console.error(
                    "Email worker failed",
                    error
                );
            });
    }, 5_000);

emailWorkerTimer.unref();

// ==========================
// ACCOUNT TOKEN CLEANUP
// ==========================

const accountTokenCleanupTimer =
    setInterval(() => {
        void accountTokenRepository
            .cleanupExpired()
            .catch((error) => {
                console.error(
                    "Account token cleanup failed",
                    error
                );
            });
    }, 60 * 60 * 1000);

accountTokenCleanupTimer.unref();

// ==========================
// GRACEFUL SHUTDOWN
// ==========================

async function shutdown(
    signal: string
): Promise<void> {
    console.log(
        `${signal} received. Shutting down...`
    );

    clearInterval(
        reservationCleanupTimer
    );

    clearInterval(
        fiscalWorkerTimer
    );

    clearInterval(
        emailWorkerTimer
    );

    clearInterval(
        accountTokenCleanupTimer
    );

    server.close(
        async () => {
            try {
                await db.end();
                process.exit(0);
            } catch (error) {
                console.error(error);
                process.exit(1);
            }
        }
    );

    setTimeout(
        () => process.exit(1),
        10_000
    ).unref();
}

process.on(
    "SIGTERM",
    () => void shutdown("SIGTERM")
);

process.on(
    "SIGINT",
    () => void shutdown("SIGINT")
);

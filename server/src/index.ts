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
import { OrderRepository } from "./Database/repositories/OrderRepository";
import { OrderItemRepository } from "./Database/repositories/OrderItemRepository";
import { PaymentRepository } from "./Database/repositories/PaymentRepository";

import { UserService } from "./Services/UserService";
import { AccountService } from "./Services/AccountService";
import { MfaService } from "./Services/MfaService";
import { EmailService } from "./Services/EmailService";
import { ProductService } from "./Services/ProductService";
import { OrderService } from "./Services/OrderService";
import { PaymentService } from "./Services/PaymentService";

import { createEmailProvider } from "./Integrations/email/createEmailProvider";
import { createPaymentGateway } from "./Integrations/payment/createPaymentGateway";

import { AuthController } from "./WebAPI/controllers/AuthController";
import { ProductController } from "./WebAPI/controllers/ProductController";
import { OrderController } from "./WebAPI/controllers/OrderController";
import { PaymentController } from "./WebAPI/controllers/PaymentController";

import { createAuthRoutes } from "./WebAPI/routes/authRoutes";
import { createProductRoutes } from "./WebAPI/routes/productRoutes";
import { createOrderRoutes } from "./WebAPI/routes/orderRoutes";
import { createPaymentRoutes } from "./WebAPI/routes/paymentRoutes";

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

const orderRepository =
    new OrderRepository(db);

const orderItemRepository =
    new OrderItemRepository(db);

const paymentRepository =
    new PaymentRepository(db);

// ==========================
// INTEGRATIONS
// ==========================

const emailProvider =
    createEmailProvider();

const paymentGateway =
    createPaymentGateway();

// ==========================
// SERVICES
// ==========================

const emailService =
    new EmailService(emailProvider);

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

const orderService =
    new OrderService(
        db,
        orderRepository,
        orderItemRepository
    );

const paymentService =
    new PaymentService(
        db,
        paymentRepository,
        orderRepository,
        paymentGateway
    );

// ==========================
// CONTROLLERS
// ==========================

const authController =
    new AuthController(userService);

const productController =
    new ProductController(productService);

const orderController =
    new OrderController(orderService);

const paymentController =
    new PaymentController(paymentService);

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
                paymentProvider: paymentGateway.name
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
    "/api/products",
    createProductRoutes(productController)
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
    }
);

// ==========================
// ORDER RESERVATION CLEANUP
// ==========================

const reservationCleanupTimer =
    setInterval(() => {
        void orderService
            .releaseExpiredCardReservations()
            .catch((error) => {
                console.error(
                    "Reservation cleanup failed",
                    error
                );
            });
    }, 60_000);

reservationCleanupTimer.unref();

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

import express, {
    NextFunction,
    Request,
    Response
} from "express";
import path from "path";

import {
    assertDatabaseUtcSession,
    db,
    getDatabaseClockStatus
} from "./config/db";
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
import { ShipmentRepository } from "./Database/repositories/ShipmentRepository";
import { EmailChangeRepository } from "./Database/repositories/EmailChangeRepository";
import { AdminRepository } from "./Database/repositories/AdminRepository";
import { AdminEmailLoginCodeRepository } from "./Database/repositories/AdminEmailLoginCodeRepository";

import { UserService } from "./Services/UserService";
import { AccountService } from "./Services/AccountService";
import { MfaService } from "./Services/MfaService";
import { EmailService } from "./Services/EmailService";
import { EmailObligationRepairService } from "./Services/EmailObligationRepairService";
import { ProductService } from "./Services/ProductService";
import { ProductImageService } from "./Services/ProductImageService";
import { OrderService } from "./Services/OrderService";
import { PaymentService } from "./Services/PaymentService";
import { FiscalService } from "./Services/FiscalService";
import { EmailWorker } from "./Services/EmailWorker";
import { RefundService } from "./Services/RefundService";
import { ShippingService } from "./Services/ShippingService";
import { AdminService } from "./Services/AdminService";
import { PaymentReconciliationService } from "./Services/PaymentReconciliationService";

import { createEmailProvider } from "./Integrations/email/createEmailProvider";
import { createPaymentGateway } from "./Integrations/payment/createPaymentGateway";
import { createFiscalProvider } from "./Integrations/fiscal/createFiscalProvider";
import { createStorageProvider } from "./Integrations/storage/createStorageProvider";
import { LocalStorageProvider } from "./Integrations/storage/LocalStorageProvider";
import { createShippingProvider } from "./Integrations/shipping/createShippingProvider";

import { AuthController } from "./WebAPI/controllers/AuthController";
import { ProductController } from "./WebAPI/controllers/ProductController";
import { ProductImageController } from "./WebAPI/controllers/ProductImageController";
import { OrderController } from "./WebAPI/controllers/OrderController";
import { PaymentController } from "./WebAPI/controllers/PaymentController";
import { FiscalController } from "./WebAPI/controllers/FiscalController";
import { AccountSecurityController } from "./WebAPI/controllers/AccountSecurityController";
import { RefundController } from "./WebAPI/controllers/RefundController";
import { ShippingController } from "./WebAPI/controllers/ShippingController";
import { AccountManagementController } from "./WebAPI/controllers/AccountManagementController";
import { AdminController } from "./WebAPI/controllers/AdminController";
import { ReconciliationController } from "./WebAPI/controllers/ReconciliationController";

import { WishlistRepository } from "./Database/repositories/WishlistRepository";
import { createWishlistRoutes } from "./WebAPI/routes/wishlistRoutes";

import { WholesaleService } from "./Services/WholesaleService";
import { createWholesaleRoutes, createWholesaleAdminRoutes } from "./WebAPI/routes/wholesaleRoutes";
import { createContactRoutes } from "./WebAPI/routes/contactRoutes";
import { createAuthRoutes } from "./WebAPI/routes/authRoutes";
import { createProductRoutes } from "./WebAPI/routes/productRoutes";
import { createOrderRoutes } from "./WebAPI/routes/orderRoutes";
import { createPaymentRoutes } from "./WebAPI/routes/paymentRoutes";
import { createFiscalRoutes } from "./WebAPI/routes/fiscalRoutes";
import { createAccountSecurityRoutes } from "./WebAPI/routes/accountSecurityRoutes";
import { createRefundRoutes } from "./WebAPI/routes/refundRoutes";
import { createShippingRoutes } from "./WebAPI/routes/shippingRoutes";
import { createAccountManagementRoutes } from "./WebAPI/routes/accountManagementRoutes";
import { createAdminRoutes } from "./WebAPI/routes/adminRoutes";
import { createReconciliationRoutes } from "./WebAPI/routes/reconciliationRoutes";

import {
    accountRateLimitKey,
    createRateLimiter,
    userAndIpRateLimitKey
} from "./Middleware/rateLimitMiddleware";
import { requestContextMiddleware } from "./Middleware/requestContextMiddleware";
import { requireAdmin, requireAuth } from "./Middleware/authMiddleware";
import { createAdminAuditMiddleware } from "./Middleware/adminAuditMiddleware";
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

const shipmentRepository =
    new ShipmentRepository(db);

const emailChangeRepository =
    new EmailChangeRepository(db);

const adminRepository =
    new AdminRepository(db);

const adminEmailLoginCodeRepository =
    new AdminEmailLoginCodeRepository(db);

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

const shippingProvider =
    createShippingProvider();

// ==========================
// SERVICES
// ==========================

const emailService =
    new EmailService(emailOutboxRepository);

const wholesaleService = new WholesaleService(db, emailService);

const emailObligationRepairService =
    new EmailObligationRepairService(
        db,
        orderRepository,
        emailService
    );

const emailWorker =
    new EmailWorker(
        emailOutboxRepository,
        emailProvider
    );

const mfaService =
    new MfaService(
        userRepository,
        adminEmailLoginCodeRepository,
        emailService
    );

const accountService =
    new AccountService(
        userRepository,
        authSessionRepository,
        accountTokenRepository,
        emailService,
        mfaService,
        emailChangeRepository,
        auditRepository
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
        emailService,
        wholesaleService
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

const shippingService =
    new ShippingService(
        db,
        orderRepository,
        shipmentRepository,
        shippingProvider,
        emailService,
        auditRepository
    );

const adminService =
    new AdminService(
        adminRepository,
        userRepository,
        mfaService,
        emailService
    );

const reconciliationService =
    new PaymentReconciliationService(
        db,
        refundService,
        auditRepository,
        emailService
    );

// ==========================
// CONTROLLERS
// ==========================

const authController =
    new AuthController(userService, wholesaleService);

const productController =
    new ProductController(productService, productImageService, wholesaleService);

const productImageController =
    new ProductImageController(productImageService);

const orderController =
    new OrderController(
        orderService,
        adminService,
        auditRepository
    );

const paymentController =
    new PaymentController(paymentService);

const fiscalController =
    new FiscalController(
        fiscalService,
        adminService
    );

const accountSecurityController =
    new AccountSecurityController(accountService);

const refundController =
    new RefundController(
        refundService,
        adminService
    );

const shippingController =
    new ShippingController(shippingService);

const accountManagementController =
    new AccountManagementController(accountService, wholesaleService);

const adminController =
    new AdminController(
        adminService,
        productService,
        productImageService
    );

const reconciliationController =
    new ReconciliationController(
        reconciliationService,
        adminService
    );

// ==========================
// RATE LIMITERS
// ==========================

const globalLimiter = createRateLimiter(
    env.GLOBAL_RATE_LIMIT_WINDOW_MS,
    env.GLOBAL_RATE_LIMIT_MAX,
    {
        maxBuckets: env.RATE_LIMIT_MAX_BUCKETS,
        message: "Too many requests from this network. Try again later."
    }
);

const authIpLimiter = createRateLimiter(
    15 * 60 * 1000,
    env.AUTH_RATE_LIMIT_MAX,
    {
        maxBuckets: env.RATE_LIMIT_MAX_BUCKETS,
        message: "Too many authentication requests. Try again later."
    }
);

const authAccountLimiter = createRateLimiter(
    15 * 60 * 1000,
    env.AUTH_ACCOUNT_RATE_LIMIT_MAX,
    {
        maxBuckets: env.RATE_LIMIT_MAX_BUCKETS,
        keyGenerator: accountRateLimitKey,
        message: "Too many authentication attempts for this account. Try again later."
    }
);

const checkoutLimiter = createRateLimiter(
    15 * 60 * 1000,
    env.CHECKOUT_RATE_LIMIT_MAX,
    {
        maxBuckets: env.RATE_LIMIT_MAX_BUCKETS,
        keyGenerator: userAndIpRateLimitKey,
        message: "Too many checkout attempts. Try again later."
    }
);

const listSearchLimiter = createRateLimiter(
    60 * 1000,
    env.SEARCH_RATE_LIMIT_MAX,
    {
        maxBuckets: env.RATE_LIMIT_MAX_BUCKETS,
        keyGenerator: userAndIpRateLimitKey,
        message: "Too many list/search requests. Try again later."
    }
);

const paymentLimiter = createRateLimiter(
    15 * 60 * 1000,
    120,
    { maxBuckets: env.RATE_LIMIT_MAX_BUCKETS }
);

const paymentWebhookLimiter = createRateLimiter(
    60 * 1000,
    120,
    { maxBuckets: env.RATE_LIMIT_MAX_BUCKETS }
);

const adminLimiter = createRateLimiter(
    15 * 60 * 1000,
    600,
    { maxBuckets: env.RATE_LIMIT_MAX_BUCKETS }
);

// ==========================
// REQUEST CONTEXT
// ==========================

app.use(requestContextMiddleware);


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

        res.setHeader(
            "Content-Security-Policy",
            [
                "default-src 'self'",
                "base-uri 'self'",
                "object-src 'none'",
                "frame-ancestors 'none'",
                "form-action 'self'",
                "script-src 'self'",
                "style-src 'self' 'unsafe-inline'",
                "font-src 'self' data:",
                "img-src 'self' data: blob: https:",
                "connect-src 'self' https:",
                "frame-src https://maps.google.com https://www.google.com",
                "media-src 'self'",
                "worker-src 'self' blob:",
                "manifest-src 'self'"
            ].join("; ")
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
                "Access-Control-Expose-Headers",
                "X-Request-Id, Retry-After, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset"
            );

            res.setHeader(
                "Access-Control-Allow-Methods",
                "GET, POST, PUT, PATCH, DELETE, OPTIONS"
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
// LOCAL PRODUCT IMAGE STORAGE (development / single-server deployments)
// ==========================

app.use("/api", globalLimiter);
const imageReadLimiter = createRateLimiter(60_000, 1200, { maxBuckets: env.RATE_LIMIT_MAX_BUCKETS });

if (storageProvider instanceof LocalStorageProvider) {
    const localProductsDir = path.resolve(env.LOCAL_STORAGE_DIR, "products");

    // Only finalized products/* images are public. Temporary uploads are never
    // exposed through express.static.
    app.use(
        "/uploads/products",
        imageReadLimiter,
        express.static(localProductsDir, {
            fallthrough: true,
            immutable: true,
            maxAge: "365d",
            index: false
        })
    );

    // The admin first requests an upload intent, then posts the exact image
    // bytes here. Authentication is required even in local-storage mode.
    // This route must run before express.json() because the body is binary.
    app.post(
        "/api/uploads/product-images/:uploadId",
        requireAuth,
        requireAdmin,
        express.raw({
            type: ["image/jpeg", "image/png", "image/webp"],
            limit: env.PRODUCT_IMAGE_MAX_BYTES
        }),
        async (req: Request, res: Response, next: NextFunction) => {
            try {
                const contentType = String(req.headers["content-type"] ?? "")
                    .split(";")[0]
                    .trim()
                    .toLowerCase();

                if (!Buffer.isBuffer(req.body)) {
                    res.status(400).json({ message: "Image body is required." });
                    return;
                }

                await storageProvider.storeTemporaryUpload({
                    uploadId: String(req.params.uploadId ?? ""),
                    contentType,
                    bytes: req.body
                });

                res.sendStatus(204);
            } catch (error) {
                next(error);
            }
        }
    );
}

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

// Records successful/failed admin mutations without ever storing request bodies,
// passwords, MFA codes, card data or other secrets in the audit log.
app.use(
    createAdminAuditMiddleware(auditRepository)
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
            const databaseClock =
                await getDatabaseClockStatus();

            if (
                databaseClock.sessionTimeZone !== "+00:00" ||
                databaseClock.utcOffsetSeconds !== 0
            ) {
                throw new Error(
                    "Database session clock is not UTC."
                );
            }

            res.status(200).json({
                status: "ok",
                databaseTimeZone: databaseClock.sessionTimeZone,
                paymentProvider: paymentGateway.name,
                fiscalProvider: fiscalProvider.name,
                emailProvider: emailProvider.name,
                storageProvider: storageProvider.name,
                shippingProvider: shippingProvider.name
            });
        } catch (error) {
            next(error);
        }
    }
);

// ==========================
// ROUTES
// ==========================

app.use("/api/b2b", createWholesaleRoutes(wholesaleService));
app.use("/api/admin/b2b", adminLimiter, createWholesaleAdminRoutes(wholesaleService));
app.use("/api/contact", createContactRoutes(emailService));
app.use("/api/wishlist", createWishlistRoutes(new WishlistRepository(db)));

// Brute-force limits belong only on credential-entry routes.
// Session probes (/me), refresh and logout are intentionally excluded:
// the UI probes /me on focus/cross-tab changes, and counting those requests as
// login attempts can incorrectly lock out an already authenticated admin.
app.use("/api/auth/login", authIpLimiter, authAccountLimiter);
app.use("/api/auth/register", authIpLimiter, authAccountLimiter);

app.use(
    "/api/auth",
    createAuthRoutes(authController)
);

app.use(
    "/api/account",
    createAccountSecurityRoutes(accountSecurityController)
);

app.use(
    "/api/account",
    createAccountManagementRoutes(accountManagementController)
);

app.use(
    "/api/admin",
    adminLimiter,
    createAdminRoutes(adminController)
);

app.use(
    "/api/admin/reconciliation",
    adminLimiter,
    createReconciliationRoutes(reconciliationController)
);

app.use(
    "/api/products",
    createProductRoutes(
        productController,
        productImageController,
        listSearchLimiter
    )
);

app.use(
    "/api/orders",
    createOrderRoutes(
        orderController,
        checkoutLimiter,
        listSearchLimiter
    )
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

app.use(
    "/api/shipping",
    createShippingRoutes(shippingController)
);

// ==========================
// BUILT CLIENT (Azure / single-origin deployments)
// ==========================

const builtClientDir = path.resolve(process.cwd(), "public");

app.use(
    express.static(builtClientDir, {
        index: false,
        maxAge: "1h",
        setHeaders: (res, filePath) => {
            if (filePath.endsWith("index.html")) {
                res.setHeader("Cache-Control", "no-cache");
            }
        }
    })
);

// React Router SPA fallback. API and upload URLs deliberately continue to the
// normal 404 handler instead of being answered with index.html. Using generic
// middleware avoids Express 5 path-to-regexp catch-all syntax differences.
app.use((req: Request, res: Response, next: NextFunction) => {
    if (
        req.method !== "GET" ||
        req.path.startsWith("/api") ||
        req.path.startsWith("/uploads") ||
        !req.accepts("html")
    ) {
        next();
        return;
    }

    res.sendFile(
        path.join(builtClientDir, "index.html"),
        (error) => {
            if (error) {
                next();
            }
        }
    );
});

// ==========================
// ERRORS
// ==========================

app.use(notFoundHandler);
app.use(errorHandler);

// ==========================
// BACKGROUND WORKERS
// ==========================

let reservationCleanupRunning = false;

async function runReservationCleanup(): Promise<void> {
    if (reservationCleanupRunning) {
        return;
    }

    reservationCleanupRunning = true;

    try {
        const released =
            await orderService.releaseExpiredReservations(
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

let fiscalWorkerRunning = false;

const runFiscalWorker = async (): Promise<void> => {
    if (fiscalWorkerRunning) {
        return;
    }

    fiscalWorkerRunning = true;

    try {
        await fiscalService.processPendingJobs(10);
    } catch (error) {
        console.error(
            "Fiscal worker failed",
            error
        );
    } finally {
        fiscalWorkerRunning = false;
    }
};

let emailWorkerRunning = false;

const runEmailWorker = (): void => {
    if (emailWorkerRunning) {
        return;
    }

    emailWorkerRunning = true;

    void (async () => {
        try {
            try {
                await emailObligationRepairService.repairMissing(20);
            } catch (error) {
                console.error(
                    "Email obligation repair failed",
                    error
                );
            }

            await emailWorker.processPending(20);
        } catch (error) {
            console.error(
                "Email worker failed",
                error
            );
        } finally {
            emailWorkerRunning = false;
        }
    })();
};

// ==========================
// SERVER STARTUP
// ==========================

type ServerHandle = ReturnType<typeof app.listen>;

let server: ServerHandle | null = null;
let reservationCleanupTimer: NodeJS.Timeout | null = null;
let fiscalWorkerTimer: NodeJS.Timeout | null = null;
let emailWorkerTimer: NodeJS.Timeout | null = null;
let reconciliationAlertTimer: NodeJS.Timeout | null = null;
let accountTokenCleanupTimer: NodeJS.Timeout | null = null;

async function startServer(): Promise<void> {
    // Do not accept HTTP traffic until the DB clock invariant is proven.
    const databaseClock = await assertDatabaseUtcSession();

    console.log(
        `Database session time zone: ${databaseClock.sessionTimeZone}`
    );

    server = app.listen(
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

            console.log(
                `Shipping provider: ${shippingProvider.name}`
            );

            if (env.SHOWCASE_MODE) {
                console.warn(
                    "SHOWCASE MODE is enabled: mock fiscalization / console email / disabled persistent image storage may be used. Do not treat this deployment as production commerce."
                );
            }
        }
    );

    // Slow-client / request-hanging protection. Keep these below typical proxy
    // timeouts so the application does not hold sockets indefinitely.
    server.requestTimeout = 30_000;
    server.headersTimeout = 35_000;
    server.keepAliveTimeout = 5_000;
    server.maxRequestsPerSocket = 1000;

    void runReservationCleanup();
    reservationCleanupTimer = setInterval(
        () => void runReservationCleanup(),
        env.RESERVATION_CLEANUP_INTERVAL_SECONDS * 1000
    );
    reservationCleanupTimer.unref();

    void runFiscalWorker();
    fiscalWorkerTimer = setInterval(
        () => void runFiscalWorker(),
        15_000
    );
    fiscalWorkerTimer.unref();

    // Flush queued transactional email immediately after startup, then poll.
    runEmailWorker();
    emailWorkerTimer = setInterval(
        runEmailWorker,
        5_000
    );
    emailWorkerTimer.unref();

    reconciliationAlertTimer = setInterval(
        () => {
            void reconciliationService
                .alertOpenJobs()
                .catch((error) => {
                    console.error(
                        "Payment reconciliation alert worker failed",
                        error
                    );
                });
        },
        env.RECONCILIATION_ALERT_INTERVAL_SECONDS * 1000
    );
    reconciliationAlertTimer.unref();

    accountTokenCleanupTimer = setInterval(
        () => {
            void Promise.all([
                accountTokenRepository.cleanupExpired(),
                emailChangeRepository.cleanupExpired(),
                authSessionRepository.cleanupExpired()
            ]).catch((error) => {
                console.error(
                    "Account/session cleanup failed",
                    error
                );
            });
        },
        60 * 60 * 1000
    );
    accountTokenCleanupTimer.unref();
}

// ==========================
// GRACEFUL SHUTDOWN
// ==========================

let shuttingDown = false;

async function shutdown(
    signal: string
): Promise<void> {
    if (shuttingDown) {
        return;
    }
    shuttingDown = true;

    console.log(
        `${signal} received. Shutting down...`
    );

    if (reservationCleanupTimer) clearInterval(reservationCleanupTimer);
    if (fiscalWorkerTimer) clearInterval(fiscalWorkerTimer);
    if (emailWorkerTimer) clearInterval(emailWorkerTimer);
    if (reconciliationAlertTimer) clearInterval(reconciliationAlertTimer);
    if (accountTokenCleanupTimer) clearInterval(accountTokenCleanupTimer);

    const forceExitTimer = setTimeout(
        () => process.exit(1),
        10_000
    );
    forceExitTimer.unref();

    if (!server) {
        try {
            await db.end();
            process.exit(0);
        } catch (error) {
            console.error(error);
            process.exit(1);
        }
        return;
    }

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
}

process.on(
    "SIGTERM",
    () => void shutdown("SIGTERM")
);

process.on(
    "SIGINT",
    () => void shutdown("SIGINT")
);

void startServer().catch(async (error) => {
    console.error(
        "AnglingMaster API startup failed.",
        error
    );

    try {
        await db.end();
    } finally {
        process.exit(1);
    }
});

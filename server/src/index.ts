import express, { NextFunction, Request, Response } from "express";
import { db } from "./config/db";
import { env } from "./config/env";
import { UserRepository } from "./Database/repositories/UserRepository";
import { AuthSessionRepository } from "./Database/repositories/AuthSessionRepository";
import { ProductRepository } from "./Database/repositories/ProductRepository";
import { OrderRepository } from "./Database/repositories/OrderRepository";
import { OrderItemRepository } from "./Database/repositories/OrderItemRepository";
import { UserService } from "./Services/UserService";
import { ProductService } from "./Services/ProductService";
import { OrderService } from "./Services/OrderService";
import { AuthController } from "./WebAPI/controllers/AuthController";
import { ProductController } from "./WebAPI/controllers/ProductController";
import { OrderController } from "./WebAPI/controllers/OrderController";
import { createAuthRoutes } from "./WebAPI/routes/authRoutes";
import { createProductRoutes } from "./WebAPI/routes/productRoutes";
import { createOrderRoutes } from "./WebAPI/routes/orderRoutes";
import { createRateLimiter } from "./Middleware/rateLimitMiddleware";
import { errorHandler, notFoundHandler } from "./Middleware/errorMiddleware";

const app = express();

if (env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

app.disable("x-powered-by");

app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

    if (env.NODE_ENV === "production") {
        res.setHeader(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains"
        );
    }

    next();
});

app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;

    if (origin === env.CLIENT_ORIGIN) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    }

    if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
    }

    next();
});

app.use(express.json({ limit: "100kb" }));

const userRepository = new UserRepository(db);
const authSessionRepository = new AuthSessionRepository(db);
const productRepository = new ProductRepository(db);
const orderRepository = new OrderRepository(db);
const orderItemRepository = new OrderItemRepository(db);

const userService = new UserService(userRepository, authSessionRepository);
const productService = new ProductService(productRepository);
const orderService = new OrderService(db, orderRepository, orderItemRepository);

const authController = new AuthController(userService);
const productController = new ProductController(productService);
const orderController = new OrderController(orderService);

const authLimiter = createRateLimiter(15 * 60 * 1000, 30);

app.get("/api/health", async (_req: Request, res: Response, next: NextFunction) => {
    try {
        await db.query("SELECT 1");
        res.status(200).json({ status: "ok" });
    } catch (error) {
        next(error);
    }
});

app.use("/api/auth", authLimiter, createAuthRoutes(authController));
app.use("/api/products", createProductRoutes(productController));
app.use("/api/orders", createOrderRoutes(orderController));

app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(env.PORT, () => {
    console.log(`AnglingMaster API listening on port ${env.PORT}`);
});

const reservationCleanupTimer = setInterval(() => {
    void orderService.releaseExpiredCardReservations().catch((error) => {
        console.error("Reservation cleanup failed", error);
    });
}, 60_000);
reservationCleanupTimer.unref();

async function shutdown(signal: string): Promise<void> {
    console.log(`${signal} received. Shutting down...`);

    clearInterval(reservationCleanupTimer);

    server.close(async () => {
        try {
            await db.end();
            process.exit(0);
        } catch (error) {
            console.error(error);
            process.exit(1);
        }
    });

    setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

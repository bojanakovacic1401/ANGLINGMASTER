import { NextFunction, Request, Response } from "express";
import { HttpError } from "./errorMiddleware";

type Bucket = {
    count: number;
    resetAt: number;
};

/**
 * Small single-instance limiter. Replace its in-memory store with Redis or
 * another shared store when running more than one API instance.
 */
export function createRateLimiter(windowMs: number, maxRequests: number) {
    const buckets = new Map<string, Bucket>();

    return (req: Request, _res: Response, next: NextFunction): void => {
        const now = Date.now();
        const key = req.ip || req.socket.remoteAddress || "unknown";
        const bucket = buckets.get(key);

        if (!bucket || bucket.resetAt <= now) {
            buckets.set(key, { count: 1, resetAt: now + windowMs });
            next();
            return;
        }

        bucket.count += 1;

        if (bucket.count > maxRequests) {
            next(new HttpError(429, "Too many requests. Try again later."));
            return;
        }

        next();
    };
}

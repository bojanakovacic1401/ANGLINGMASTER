import { NextFunction, Request, Response } from "express";
import { createHash } from "crypto";
import { HttpError } from "./errorMiddleware";

type Bucket = {
    count: number;
    resetAt: number;
    touchedAt: number;
};

export type RateLimiterOptions = {
    maxBuckets?: number;
    keyGenerator?: (req: Request) => string;
    message?: string;
};

function defaultKey(req: Request): string {
    return req.ip || req.socket.remoteAddress || "unknown";
}

function compactKey(value: string): string {
    if (value.length <= 240) {
        return value;
    }

    return createHash("sha256")
        .update(value)
        .digest("hex");
}

/**
 * Bounded, single-process fixed-window limiter.
 *
 * It deliberately caps the number of tracked keys so an attacker cannot grow
 * an unbounded Map. For multi-instance production deployments, put an edge
 * limiter (CDN/reverse proxy/WAF) in front of the API or replace this store
 * with a shared Redis-backed implementation.
 */
export function createRateLimiter(
    windowMs: number,
    maxRequests: number,
    options: RateLimiterOptions = {}
) {
    if (!Number.isInteger(windowMs) || windowMs < 1000) {
        throw new Error("Rate limiter windowMs must be at least 1000ms.");
    }

    if (!Number.isInteger(maxRequests) || maxRequests < 1) {
        throw new Error("Rate limiter maxRequests must be a positive integer.");
    }

    const maxBuckets = options.maxBuckets ?? 10_000;

    if (!Number.isInteger(maxBuckets) || maxBuckets < 100) {
        throw new Error("Rate limiter maxBuckets must be at least 100.");
    }

    const keyGenerator = options.keyGenerator ?? defaultKey;
    const buckets = new Map<string, Bucket>();
    let operationsSinceSweep = 0;

    function sweep(now: number): void {
        for (const [key, bucket] of buckets) {
            if (bucket.resetAt <= now) {
                buckets.delete(key);
            }
        }

        while (buckets.size >= maxBuckets) {
            const oldestKey = buckets.keys().next().value as string | undefined;

            if (!oldestKey) {
                break;
            }

            buckets.delete(oldestKey);
        }
    }

    return (req: Request, res: Response, next: NextFunction): void => {
        const now = Date.now();
        operationsSinceSweep += 1;

        if (operationsSinceSweep >= 256 || buckets.size >= maxBuckets) {
            operationsSinceSweep = 0;
            sweep(now);
        }

        const key = compactKey(keyGenerator(req) || defaultKey(req));
        let bucket = buckets.get(key);

        if (!bucket || bucket.resetAt <= now) {
            if (buckets.size >= maxBuckets) {
                sweep(now);
            }

            bucket = {
                count: 1,
                resetAt: now + windowMs,
                touchedAt: now
            };

            buckets.set(key, bucket);
        } else {
            bucket.count += 1;
            bucket.touchedAt = now;

            // Refresh insertion order so eviction approximates LRU.
            buckets.delete(key);
            buckets.set(key, bucket);
        }

        const remaining = Math.max(0, maxRequests - bucket.count);
        res.setHeader("RateLimit-Limit", String(maxRequests));
        res.setHeader("RateLimit-Remaining", String(remaining));
        res.setHeader(
            "RateLimit-Reset",
            String(Math.ceil(bucket.resetAt / 1000))
        );

        if (bucket.count > maxRequests) {
            const retryAfterSeconds = Math.max(
                1,
                Math.ceil((bucket.resetAt - now) / 1000)
            );
            res.setHeader("Retry-After", String(retryAfterSeconds));

            next(
                new HttpError(
                    429,
                    options.message ?? "Too many requests. Try again later."
                )
            );
            return;
        }

        next();
    };
}

export function userAndIpRateLimitKey(req: Request): string {
    const ip = defaultKey(req);
    const userId = req.user?.id ?? "anonymous";
    return `u:${userId}|ip:${ip}`;
}

export function accountAndIpRateLimitKey(req: Request): string {
    const ip = defaultKey(req);
    const body = req.body as Record<string, unknown> | undefined;
    const rawEmail = typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const account = rawEmail || `session:${req.user?.id ?? "unknown"}`;
    return `account:${account}|ip:${ip}`;
}

export function accountRateLimitKey(req: Request): string {
    const body = req.body as Record<string, unknown> | undefined;
    const rawEmail = typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    // Refresh/logout requests do not contain an email. Their per-session abuse
    // is still covered by the IP/global limiter and the refresh replay logic.
    return rawEmail
        ? `account:${rawEmail}`
        : `account:anonymous:${defaultKey(req)}`;
}
export function emailTargetRateLimitKey(req: Request): string {
    const body = req.body as Record<string, unknown> | undefined;
    const rawEmail = typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (!rawEmail) {
        return `email:invalid|ip:${defaultKey(req)}`;
    }

    const emailHash = createHash("sha256")
        .update(rawEmail)
        .digest("hex");

    return `email:${emailHash}`;
}


import { Router } from "express";
import { WishlistRepository, WISHLIST_LIMIT } from "../../Database/repositories/WishlistRepository";
import { requireAuth } from "../../Middleware/authMiddleware";
import { HttpError } from "../../Middleware/errorMiddleware";
import { createRateLimiter } from "../../Middleware/rateLimitMiddleware";
import { env } from "../../config/env";

function validId(id: unknown): id is number {
    return typeof id === "number" && Number.isSafeInteger(id) && id > 0 && id <= 4294967295;
}

export function createWishlistRoutes(repository: WishlistRepository): Router {
    const router = Router();
    router.use(requireAuth);
    router.use(createRateLimiter(60_000, 240, {
        maxBuckets: env.RATE_LIMIT_MAX_BUCKETS,
        keyGenerator: req => String(req.user!.id),
        message: "Previše izmena favorita. Pokušaj ponovo za minut."
    }));
    router.use((req, res, next) => {
        res.setHeader("Cache-Control", "private, no-store");
        if (req.method === "GET") { next(); return; }
        if ((req.headers.origin && req.headers.origin !== env.CLIENT_ORIGIN) || (!req.headers.origin && req.get("Sec-Fetch-Site") === "cross-site")) {
            next(new HttpError(403, "Nedozvoljen izvor zahteva.")); return;
        }
        if (!req.is("application/json")) { next(new HttpError(415, "Očekivan je JSON zahtev.")); return; }
        const body: unknown = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) { next(new HttpError(400, "Neispravan zahtev.")); return; }
        const fields = body as Record<string, unknown>;
        // Ownership always comes from the verified session. This additional check
        // prevents delayed/retried browser requests being applied after an account switch.
        if (!validId(fields.accountId)) { next(new HttpError(400, "Nedostaje identifikator naloga.")); return; }
        if (fields.accountId !== req.user!.id) { next(new HttpError(409, "Nalog je promenjen. Osveži stranicu.")); return; }
        const allowed = req.method === "POST" && req.path === "/merge" ? ["accountId", "productIds"] : ["accountId"];
        if (Object.keys(fields).some(key => !allowed.includes(key))) { next(new HttpError(400, "Nedozvoljena polja zahteva.")); return; }
        next();
    });
    router.get("/", async (req, res, next) => {
        try { res.json({ accountId: req.user!.id, ...await repository.list(req.user!.id) }); }
        catch (error) { next(error); }
    });
    router.post("/merge", async (req, res, next) => {
        try {
            const ids: unknown = req.body.productIds;
            if (!Array.isArray(ids) || ids.length > WISHLIST_LIMIT || !ids.every(validId)) throw new HttpError(400, "Neispravna lista favorita.");
            res.json({ accountId: req.user!.id, ...await repository.update(req.user!.id, "merge", [...new Set<number>(ids)]) });
        } catch (error) { next(error); }
    });
    router.delete("/", async (req, res, next) => {
        try { res.json({ accountId: req.user!.id, ...await repository.update(req.user!.id, "clear") }); }
        catch (error) { next(error); }
    });
    for (const method of ["put", "delete"] as const) {
        router[method]("/:productId", async (req, res, next) => {
            try {
                const raw = req.params.productId;
                if (typeof raw !== "string" || !/^[1-9][0-9]*$/.test(raw) || !validId(Number(raw))) throw new HttpError(400, "Neispravan proizvod.");
                res.json({ accountId: req.user!.id, ...await repository.update(req.user!.id, method === "put" ? "add" : "remove", [Number(raw)]) });
            } catch (error) { next(error); }
        });
    }
    return router;
}

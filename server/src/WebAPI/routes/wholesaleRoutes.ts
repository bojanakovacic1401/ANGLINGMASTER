import { NextFunction, Request, Response, Router } from "express";
import { optionalAuth, requireAuth, requireAdmin } from "../../Middleware/authMiddleware";
import { HttpError } from "../../Middleware/errorMiddleware";
import { createRateLimiter } from "../../Middleware/rateLimitMiddleware";
import { WholesaleService } from "../../Services/WholesaleService";

function id(value: unknown): number {
    const n = Number(value);
    if (!Number.isSafeInteger(n) || n < 1) throw new HttpError(400, "Neispravan ID.");
    return n;
}
function body(req: Request, allowed: string[]): Record<string, unknown> {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body) || Object.keys(req.body).some(key => !allowed.includes(key))) throw new HttpError(400, "Neispravni podaci zahteva.");
    return req.body;
}
const wrap = (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
export function createWholesaleRoutes(service: WholesaleService): Router {
    const router = Router();
    router.get("/me", optionalAuth, wrap(async (req, res) => {
        res.setHeader("Cache-Control", "private, no-store");
        res.json({ wholesale: await service.account(req.user?.id ?? null) });
    }));
    router.post("/activate", createRateLimiter(15 * 60_000, 20), wrap(async (req, res) => {
        const input = body(req, ["token", "password"]);
        await service.activate(input.token, input.password);
        res.sendStatus(204);
    }));
    return router;
}
export function createWholesaleAdminRoutes(service: WholesaleService): Router {
    const router = Router();
    router.use(requireAuth, requireAdmin);
    router.get("/accounts", wrap(async (req, res) => {
        const keys = Object.keys(req.query);
        const raw = req.query.page;
        if (keys.some(key => key !== "page") || (raw !== undefined && (typeof raw !== "string" || !/^[0-9]+$/.test(raw)))) {
            throw new HttpError(400, "Only a single decimal page query is supported.");
        }
        const page = raw === undefined ? 1 : Number(raw);
        if (!Number.isSafeInteger(page) || page < 1 || page > 1_000_000) throw new HttpError(400, "Invalid page.");
        res.json({ accounts: await service.listAccounts(page), page });
    }));
    router.post("/accounts", wrap(async (req, res) => {
        const input = body(req, ["email", "name", "lastname", "companyName", "pib", "registrationNumber", "address", "city", "postalCode", "phone", "shippingCost"]);
        res.status(201).json(await service.approve(input, req.user!.id));
    }));
    router.put("/accounts/:id", wrap(async (req, res) => {
        const input = body(req, ["email", "name", "lastname", "companyName", "pib", "registrationNumber", "address", "city", "postalCode", "phone", "shippingCost"]);
        res.json(await service.updateAccount(id(req.params.id), input, req.user!.id));
    }));
    router.patch("/accounts/:id", wrap(async (req, res) => {
        const input = body(req, ["active"]);
        if (typeof input.active !== "boolean") throw new HttpError(400, "Status mora biti da/ne.");
        await service.setActive(id(req.params.id), input.active);
        res.sendStatus(204);
    }));
    router.post("/accounts/:id/invite", wrap(async (req, res) => {
        body(req, []);
        await service.resendInvitation(id(req.params.id));
        res.sendStatus(204);
    }));
    router.get("/products/:id", wrap(async (req, res) => {
        const productId = id(req.params.id);
        res.json({ rule: (await service.rules([productId])).get(productId) ?? null });
    }));
    router.put("/products/:id", wrap(async (req, res) => {
        const input = body(req, ["enabled", "unitPrice", "packSize", "mode", "allowedVariantIds", "variantPrices"]);
        await service.saveRule(id(req.params.id), input);
        res.sendStatus(204);
    }));
    return router;
}

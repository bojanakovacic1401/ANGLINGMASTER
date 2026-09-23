import { Router } from "express";
import { env } from "../../config/env";
import { HttpError } from "../../Middleware/errorMiddleware";
import { createRateLimiter } from "../../Middleware/rateLimitMiddleware";
import { EmailService } from "../../Services/EmailService";

const emailPattern = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const singleLine = /[\u0000-\u001f\u007f]/;
const accepted = { message: "Poruka je primljena. Odgovorićemo vam u najkraćem mogućem roku." };

export function createContactRoutes(emailService: EmailService): Router {
    const router = Router();
    router.post("/", createRateLimiter(15 * 60_000, env.CONTACT_RATE_LIMIT_MAX, {
        maxBuckets: env.RATE_LIMIT_MAX_BUCKETS,
        message: "Poslali ste previše zahteva. Pokušajte ponovo za 15 minuta."
    }), async (req, res, next) => {
        try {
            if (req.headers.origin && req.headers.origin !== env.CLIENT_ORIGIN) {
                throw new HttpError(403, "Nedozvoljen izvor zahteva.");
            }
            if (!req.is("application/json")) throw new HttpError(415, "Očekivan je JSON zahtev.");
            const body: unknown = req.body;
            if (!body || typeof body !== "object" || Array.isArray(body)) {
                throw new HttpError(400, "Unesite podatke za kontakt.");
            }
            const fields = body as Record<string, unknown>;
            if (Object.keys(fields).some(key => !["name", "email", "phone", "message", "website"].includes(key))) {
                throw new HttpError(400, "Zahtev sadrži nedozvoljena polja.");
            }
            const read = (key: string, min: number, max: number, optional = false): string => {
                const value = fields[key];
                if (optional && value === undefined) return "";
                if (typeof value !== "string" || value.trim().length < min || value.length > max) {
                    throw new HttpError(400, "Proverite obavezna polja i dužinu poruke.");
                }
                return value.trim();
            };
            const name = read("name", 2, 120), email = read("email", 3, 254).toLowerCase();
            const phone = read("phone", 0, 30, true), message = read("message", 10, 5000);
            const website = read("website", 0, 200, true);
            if (singleLine.test(name) || !emailPattern.test(email) ||
                (phone && (!/^[+0-9() ./-]{6,30}$/.test(phone) || !/\d/.test(phone))) ||
                /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message)) {
                throw new HttpError(400, "Proverite ime, email, telefon i poruku.");
            }
            const key = req.get("Idempotency-Key");
            if (!key || !/^[A-Za-z0-9._:-]{16,100}$/.test(key)) {
                throw new HttpError(400, "Nedostaje ispravan identifikator poruke.");
            }
            // Quietly discard the honeypot. Never accept a recipient from a client.
            if (website) { res.status(202).json(accepted); return; }
            if (env.EMAIL_PROVIDER !== "resend" || !env.CONTACT_NOTIFICATION_EMAIL) {
                throw new HttpError(503, "Kontakt forma trenutno nije dostupna. Pišite nam direktno na email ili pokušajte kasnije.");
            }
            // Persist before acknowledging. Existing worker delivers/retries the email.
            await emailService.sendContactMessage({name, email, phone, message}, key);
            res.status(202).json(accepted);
        } catch (error) { next(error); }
    });
    return router;
}

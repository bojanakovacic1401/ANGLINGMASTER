import { runTransaction } from "../Database/transaction";
import { randomBytes, randomUUID, createHash } from "crypto";
import bcrypt from "bcryptjs";
import { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { Product } from "../Domain/models/Product";
import { PublicUser } from "../Domain/models/User";
import { WholesaleAccount, WholesaleRule } from "../Domain/wholesale";
import { HttpError } from "../Middleware/errorMiddleware";
import { EmailService } from "./EmailService";

const parseJson = <T>(value: unknown): T => (typeof value === "string" ? JSON.parse(value) : value) as T;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const fail = (message: string): never => { throw new HttpError(400, message); };
function text(value: unknown, label: string, max: number): string {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) return fail(`Neispravno polje: ${label}.`);
    return value.trim();
}
function money(value: unknown, allowZero = false): string {
    if (typeof value !== "string" || !/^\d{1,8}(\.\d{1,2})?$/.test(value) || (!allowZero && Number(value) <= 0)) return fail("Unesite ispravan iznos u RSD sa najviše dve decimale.");
    return Number(value).toFixed(2);
}
export class WholesaleService {
    public constructor(private db: Pool, private email: EmailService) {}

    public async account(userId: number | null, connection?: PoolConnection): Promise<WholesaleAccount | null> {
        if (userId === null) return null;
        const [rows] = await (connection ?? this.db).query<RowDataPacket[]>(
            `SELECT * FROM b2b_accounts WHERE user_id = ? LIMIT 1${connection ? " FOR UPDATE" : ""}`, [userId]);
        const row = rows[0];
        if (!row || !Boolean(row.is_active)) return null;
        return { userId: row.user_id, companyName: row.company_name, pib: row.pib, registrationNumber: row.registration_number,
            address: row.address, city: row.city, postalCode: row.postal_code, phone: row.phone, shippingCost: row.shipping_cost, active: true };
    }
    public async publicUser(user: PublicUser) {
        const wholesale = await this.account(user.id);
        return { ...user, customerType: wholesale ? "wholesale" : "retail", wholesale };
    }
    public async rules(ids: number[], connection?: PoolConnection): Promise<Map<number, WholesaleRule>> {
        if (!ids.length) return new Map();
        const [rows] = await (connection ?? this.db).query<RowDataPacket[]>(
            `SELECT * FROM b2b_product_rules WHERE product_id IN (${ids.map(() => "?").join(",")}) ORDER BY product_id${connection ? " FOR UPDATE" : ""}`, ids);
        return new Map(rows.map(row => [row.product_id, { productId: row.product_id, enabled: Boolean(row.is_enabled), unitPrice: row.unit_price,
            packSize: row.pack_size, mode: row.pack_mode, allowedVariantIds: parseJson<Array<number | null>>(row.allowed_variant_ids),
            variantPrices: parseJson<Record<string, string>>(row.variant_prices) }]));
    }
    public async catalog(products: Product[], userId: number | null) {
        const account = await this.account(userId);
        if (!account) return products;
        const rules = await this.rules(products.map(p => p.id));
        return products.map(product => {
            const rule = rules.get(product.id);
            if (!rule?.enabled) return { ...product, customerType: "wholesale", wholesale: null };
            // Wholesale amounts are final unit prices; retail discounts never apply.
            return { ...product, customerType: "wholesale", wholesale: rule, price: rule.unitPrice, discountPercent: 0,
                variants: product.variants.map(v => ({ ...v, price: rule.variantPrices[String(v.id)] ?? rule.unitPrice })) };
        });
    }
    public async listAccounts(page: number) {
        const [rows] = await this.db.query<RowDataPacket[]>(
            `SELECT b.*, u.email, u.name, u.lastname, u.is_active AS user_active,
                    (i.user_id IS NOT NULL AND i.used_at IS NULL) AS invitation_pending
             FROM b2b_accounts b JOIN users u ON u.user_id = b.user_id
             LEFT JOIN b2b_invitations i ON i.user_id = b.user_id ORDER BY b.user_id DESC LIMIT 50 OFFSET ?`, [(page - 1) * 50]);
        return rows.map(row => ({ userId: row.user_id, email: row.email, name: row.name, lastname: row.lastname,
            companyName: row.company_name, pib: row.pib, registrationNumber: row.registration_number, address: row.address,
            city: row.city, postalCode: row.postal_code, phone: row.phone, shippingCost: row.shipping_cost,
            active: Boolean(row.is_active), userActive: Boolean(row.user_active), invitationPending: Boolean(row.invitation_pending) }));
    }
    public async approve(input: Record<string, unknown>, actor: number): Promise<{ userId: number; created: boolean }> {
        return this.saveAccount(input, actor);
    }
    public async updateAccount(userId: number, input: Record<string, unknown>, actor: number): Promise<{ invitationSent: boolean }> {
        const result = await this.saveAccount(input, actor, userId);
        return { invitationSent: result.invitationSent };
    }
    private async saveAccount(input: Record<string, unknown>, actor: number, targetUserId?: number): Promise<{ userId: number; created: boolean; invitationSent: boolean }> {
        const email = text(input.email, "email", 120).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Neispravan email.");
        const companyName = text(input.companyName, "naziv firme", 160), pib = text(input.pib, "PIB", 9);
        const registrationNumber = text(input.registrationNumber, "matični broj", 8);
        if (!/^\d{9}$/.test(pib) || !/^\d{8}$/.test(registrationNumber)) fail("PIB mora imati 9, a matični broj 8 cifara.");
        const name = text(input.name, "ime", 60), lastname = text(input.lastname, "prezime", 60);
        const address = text(input.address, "adresa", 255), city = text(input.city, "grad", 120);
        const postalCode = text(input.postalCode, "poštanski broj", 20), phone = text(input.phone, "telefon", 30);
        const shippingCost = money(input.shippingCost, true);
        try {
            return await runTransaction(this.db, async connection => {
                const editing = targetUserId !== undefined;
                const [users] = await connection.query<RowDataPacket[]>(editing
                    ? "SELECT user_id, role, is_active, email FROM users WHERE user_id = ? LIMIT 1 FOR UPDATE"
                    : "SELECT user_id, role, is_active FROM users WHERE email = ? LIMIT 1 FOR UPDATE", [editing ? targetUserId : email]);
                let userId = users[0]?.user_id as number | undefined;
                if (editing && !userId) throw new HttpError(404, "B2B nalog nije pronađen.");
                const created = !userId;
                if (users[0] && (users[0].role !== "user" || !Boolean(users[0].is_active))) throw new HttpError(409, "B2B pristup se dodeljuje aktivnom korisniku bez administratorskih prava.");
                let emailChanged = false;
                if (editing) {
                    const [accounts] = await connection.query<RowDataPacket[]>("SELECT user_id FROM b2b_accounts WHERE user_id = ? FOR UPDATE", [userId]);
                    if (!accounts[0]) throw new HttpError(404, "B2B nalog nije pronađen.");
                    const [taken] = await connection.query<RowDataPacket[]>("SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1", [email, userId]);
                    if (taken.length) throw new HttpError(409, "Ovaj email već koristi drugi nalog. Unesite slobodan email.");
                    emailChanged = String(users[0].email).toLowerCase() !== email;
                    await connection.query(`UPDATE users SET name = ?, lastname = ?, email = ?${emailChanged ? ", email_verified_at = NULL, auth_version = auth_version + 1" : ""} WHERE user_id = ?`, [name, lastname, email, userId]);
                    if (emailChanged) {
                        await connection.query("UPDATE user_sessions SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP), revoked_reason = 'b2b_email_changed' WHERE user_id = ? AND revoked_at IS NULL", [userId]);
                        await connection.query("UPDATE account_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND used_at IS NULL", [userId]);
                        await connection.query("UPDATE email_change_requests SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND used_at IS NULL", [userId]);
                    }
                }
                if (!userId) {
                    const passwordHash = await bcrypt.hash(randomBytes(48).toString("base64url"), 12);
                    const [insert] = await connection.query<ResultSetHeader>(
                        "INSERT INTO users (name, lastname, username, email, password_hash, role) VALUES (?, ?, ?, ?, ?, 'user')",
                        [name, lastname, `b2b_${randomUUID().replaceAll("-", "").slice(0, 24)}`, email, passwordHash]);
                    userId = insert.insertId;
                }
                await connection.query(
                    `INSERT INTO b2b_accounts (user_id, company_name, pib, registration_number, address, city, postal_code, phone, shipping_cost, approved_by)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE company_name = VALUES(company_name), pib = VALUES(pib), registration_number = VALUES(registration_number),
                        address = VALUES(address), city = VALUES(city), postal_code = VALUES(postal_code), phone = VALUES(phone),
                        shipping_cost = VALUES(shipping_cost), ${editing ? "" : "is_active = TRUE,"} approved_by = VALUES(approved_by)`,
                    [userId, companyName, pib, registrationNumber, address, city, postalCode, phone, shippingCost, actor]);
                if (created || emailChanged) await this.invite(connection, userId, email);
                return { userId: userId!, created, invitationSent: created || emailChanged };
            });
        } catch (error) {
            if ((error as { code?: string }).code === "ER_DUP_ENTRY") throw new HttpError(409, targetUserId === undefined
                ? "Nalog je upravo promenjen. Osvežite spisak i pokušajte ponovo."
                : "Ovaj email već koristi drugi nalog. Unesite slobodan email.");
            throw error;
        }
    }

    public async setActive(userId: number, active: boolean): Promise<void> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            await connection.query("SELECT user_id FROM users WHERE user_id = ? FOR UPDATE", [userId]);
            const [r] = await connection.query<ResultSetHeader>("UPDATE b2b_accounts SET is_active = ? WHERE user_id = ?", [active, userId]);
            if (!r.affectedRows) throw new HttpError(404, "B2B nalog nije pronađen.");
            await connection.commit();
        } catch (e) { await connection.rollback(); throw e; } finally { connection.release(); }
    }
    private async invite(connection: PoolConnection, userId: number, email: string): Promise<void> {
        const token = randomBytes(32).toString("base64url");
        await connection.query(`INSERT INTO b2b_invitations (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 24 HOUR))
            ON DUPLICATE KEY UPDATE token_hash = VALUES(token_hash), expires_at = VALUES(expires_at), used_at = NULL`, [userId, hash(token)]);
        await this.email.sendWholesaleInvitation(email, token, connection);
    }
    public async resendInvitation(userId: number): Promise<void> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.query<RowDataPacket[]>("SELECT email FROM users WHERE user_id = ? AND role = 'user' AND is_active = TRUE FOR UPDATE", [userId]);
            const account = await this.account(userId, connection);
            const [invitations] = await connection.query<RowDataPacket[]>("SELECT used_at FROM b2b_invitations WHERE user_id = ? FOR UPDATE", [userId]);
            if (!rows[0] || !account || !invitations[0] || invitations[0].used_at) throw new HttpError(409, "Poziv je dostupan samo za neaktiviran novi B2B nalog. Za postojeći nalog koristite reset lozinke.");
            await this.invite(connection, userId, rows[0].email);
            await connection.commit();
        } catch (e) { await connection.rollback(); throw e; } finally { connection.release(); }
    }
    public async activate(token: unknown, password: unknown): Promise<void> {
        if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token) || typeof password !== "string" || password.length < 12 || password.length > 128) fail("Neispravan poziv ili lozinka. Lozinka mora imati 12–128 karaktera.");
        const digest = hash(token as string), passwordHash = await bcrypt.hash(password as string, 12);
        const [candidates] = await this.db.query<RowDataPacket[]>("SELECT user_id FROM b2b_invitations WHERE token_hash = ?", [digest]);
        if (!candidates[0]) throw new HttpError(400, "Poziv je istekao ili je već iskorišćen.");
        const userId = candidates[0].user_id;
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [users] = await connection.query<RowDataPacket[]>("SELECT user_id FROM users WHERE user_id = ? AND role = 'user' AND is_active = TRUE FOR UPDATE", [userId]);
            const account = await this.account(userId, connection);
            const [r] = await connection.query<ResultSetHeader>("UPDATE b2b_invitations SET used_at = CURRENT_TIMESTAMP WHERE user_id = ? AND token_hash = ? AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP", [userId, digest]);
            if (!users[0] || !account || !r.affectedRows) throw new HttpError(400, "Poziv je istekao ili je već iskorišćen.");
            await connection.query("UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP), auth_version = auth_version + 1 WHERE user_id = ?", [passwordHash, userId]);
            await connection.query("UPDATE user_sessions SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP), revoked_reason = 'b2b_activation' WHERE user_id = ?", [userId]);
            await connection.commit();
        } catch (e) { await connection.rollback(); throw e; } finally { connection.release(); }
    }
    public async saveRule(productId: number, input: Record<string, unknown>): Promise<void> {
        if (typeof input.enabled !== "boolean" || !Number.isInteger(input.packSize) || Number(input.packSize) < 1 || Number(input.packSize) > 1000 || !["fixed", "mixed", "both"].includes(String(input.mode))) fail("Neispravna pravila pakovanja.");
        const unitPrice = money(input.unitPrice);
        const ids = input.allowedVariantIds;
        if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => id !== null && (!Number.isSafeInteger(id) || id < 1)) || new Set(ids).size !== ids.length) fail("Izaberite dozvoljene varijante (ili osnovni proizvod).");
        const variantPrices = input.variantPrices;
        if (!variantPrices || typeof variantPrices !== "object" || Array.isArray(variantPrices) || Object.keys(variantPrices).length > 100) fail("Neispravne cene varijanti.");
        const prices: Record<string, string> = {};
        for (const [id, price] of Object.entries(variantPrices as Record<string, unknown>)) {
            if (!/^\d+$/.test(id) || !(ids as unknown[]).includes(Number(id))) fail("Cena je vezana za nedozvoljenu varijantu.");
            prices[id] = money(price);
        }
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [products] = await connection.query<RowDataPacket[]>("SELECT product_id FROM product WHERE product_id = ? FOR UPDATE", [productId]);
            if (!products[0]) throw new HttpError(404, "Proizvod nije pronađen.");
            const [variants] = await connection.query<RowDataPacket[]>("SELECT variant_id FROM product_variants WHERE product_id = ? AND is_active = TRUE", [productId]);
            if ((ids as Array<number | null>).some(id => id !== null && !variants.some(v => v.variant_id === id))) fail("Varijanta ne pripada ovom proizvodu ili nije aktivna.");
            await connection.query(`INSERT INTO b2b_product_rules (product_id, is_enabled, unit_price, pack_size, pack_mode, allowed_variant_ids, variant_prices)
                VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled), unit_price = VALUES(unit_price), pack_size = VALUES(pack_size),
                    pack_mode = VALUES(pack_mode), allowed_variant_ids = VALUES(allowed_variant_ids), variant_prices = VALUES(variant_prices)`,
                [productId, input.enabled, unitPrice, input.packSize, input.mode, JSON.stringify(ids), JSON.stringify(prices)]);
            await connection.commit();
        } catch (e) { await connection.rollback(); throw e; } finally { connection.release(); }
    }
}

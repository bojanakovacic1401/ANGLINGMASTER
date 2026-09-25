import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test, { after, before } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mysql, {
    Connection,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";

const enabled = process.env.RUN_SECURITY_INTEGRATION === "1";
const securityTest = enabled ? test : test.skip;

const PORT = Number(process.env.TEST_API_PORT ?? 5099);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DB_HOST = process.env.TEST_DB_HOST ?? "127.0.0.1";
const DB_PORT = Number(process.env.TEST_DB_PORT ?? 3306);
const DB_USER = process.env.TEST_DB_USER ?? "root";
const DB_PASSWORD = process.env.TEST_DB_PASSWORD ?? "";
const DB_NAME = process.env.TEST_DB_NAME ?? "AnglingMaster_security_test";

if (enabled && !/^[A-Za-z0-9_]+_security_test$/.test(DB_NAME)) {
    throw new Error("Use a disposable TEST_DB_NAME ending in _security_test; this database will be recreated.");
}

const JWT_SECRET = randomBytes(64).toString("hex");
const DATA_ENCRYPTION_KEY = randomBytes(32).toString("hex");
const PAYMENT_WEBHOOK_SECRET = randomBytes(32).toString("hex");
const TEST_PASSWORD = "Security-Test-Password-123!";

let adminConnection: Connection;
let db: Connection;
let serverProcess: ChildProcessWithoutNullStreams;
let processOutput = "";
let sequence = 0;
let passwordHash = "";

type SeededIdentity = {
    userId: number;
    accessToken: string;
    refreshToken: string;
    sessionId: string;
};

function nextLabel(prefix: string): string {
    sequence += 1;
    return `${prefix}_${Date.now()}_${sequence}`;
}

function sha256(value: string): string {
    return createHash("sha256").update(value).digest("hex");
}

async function waitForApi(): Promise<void> {
    const deadline = Date.now() + 20_000;

    while (Date.now() < deadline) {
        if (serverProcess.exitCode !== null) {
            throw new Error(`API exited before startup.\n${processOutput}`);
        }

        try {
            const response = await fetch(`${BASE_URL}/api/health`);
            if (response.ok) return;
        } catch {
            // Startup race.
        }

        await new Promise((resolveWait) => setTimeout(resolveWait, 150));
    }

    throw new Error(`API did not become healthy.\n${processOutput}`);
}

async function setupDatabase(): Promise<void> {
    adminConnection = await mysql.createConnection({
        host: DB_HOST,
        port: DB_PORT,
        user: DB_USER,
        password: DB_PASSWORD,
        multipleStatements: true
    });

    await adminConnection.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);

    const schemaPath = resolve(process.cwd(), "../db/schema.sql");
    const rawSchema = await readFile(schemaPath, "utf8");
    const schema = rawSchema.replaceAll("AnglingMaster", DB_NAME);
    await adminConnection.query(schema);

    db = await mysql.createConnection({
        host: DB_HOST,
        port: DB_PORT,
        user: DB_USER,
        password: DB_PASSWORD,
        database: DB_NAME
    });
}

async function startApi(): Promise<void> {
    serverProcess = spawn(
        process.execPath,
        ["--import", "tsx", "src/index.ts"],
        {
            cwd: process.cwd(),
            env: {
                ...process.env,
                NODE_ENV: "test",
                PORT: String(PORT),
                CLIENT_ORIGIN: "http://localhost:5173",
                API_PUBLIC_URL: BASE_URL,
                DB_HOST,
                DB_PORT: String(DB_PORT),
                DB_USER,
                DB_PASSWORD,
                DB_NAME,
                DB_CONNECTION_LIMIT: "10",
                DB_QUEUE_LIMIT: "100",
                JWT_SECRET,
                DATA_ENCRYPTION_KEY,
                PAYMENT_PROVIDER: "mock",
                CARD_PAYMENTS_ENABLED: "false",
                PAYMENT_WEBHOOK_SECRET,
                TERMS_VERSION: "security-test",
                EMAIL_PROVIDER: "console",
                FISCAL_PROVIDER: "mock",
                SHIPPING_PROVIDER: "manual",
                STORAGE_PROVIDER: "disabled",
                RESERVATION_CLEANUP_INTERVAL_SECONDS: "5",
                MAX_ACTIVE_COD_ORDERS: "3",
                MAX_ACTIVE_CARD_RESERVATIONS: "3",
                GLOBAL_RATE_LIMIT_MAX: "10000",
                AUTH_RATE_LIMIT_MAX: "1000",
                AUTH_ACCOUNT_RATE_LIMIT_MAX: "500",
                CHECKOUT_RATE_LIMIT_MAX: "1000",
                SEARCH_RATE_LIMIT_MAX: "5000",
                RATE_LIMIT_MAX_BUCKETS: "20000"
            },
            stdio: "pipe"
        }
    );

    const capture = (chunk: Buffer): void => {
        processOutput = `${processOutput}${chunk.toString("utf8")}`.slice(-30_000);
    };

    serverProcess.stdout.on("data", capture);
    serverProcess.stderr.on("data", capture);
    await waitForApi();
}

async function createIdentity(
    role: "user" | "admin" = "user",
    mfaEnabled = role === "admin"
): Promise<SeededIdentity> {
    const label = nextLabel(role);
    const [userResult] = await db.execute<ResultSetHeader>(
        `INSERT INTO users
            (name, lastname, username, email, password_hash, role, is_active,
             email_verified_at, mfa_enabled)
         VALUES ('Security', 'Test', ?, ?, ?, ?, TRUE, CURRENT_TIMESTAMP, ?)`,
        [
            label.slice(0, 40),
            `${label}@test.invalid`.slice(0, 120),
            passwordHash,
            role,
            mfaEnabled
        ]
    );

    const userId = userResult.insertId;
    const sessionId = randomUUID();
    const refreshToken = randomBytes(48).toString("base64url");

    await db.execute(
        `INSERT INTO user_sessions
            (session_id, user_id, refresh_token_hash, ip_address, user_agent, expires_at)
         VALUES (?, ?, ?, '127.0.0.1', 'security-test', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 DAY))`,
        [sessionId, userId, sha256(refreshToken)]
    );

    const accessToken = jwt.sign(
        {
            userId,
            role,
            mfaEnabled,
            sessionId
        },
        JWT_SECRET,
        {
            expiresIn: "15m",
            issuer: "anglingmaster-api",
            audience: "anglingmaster-web"
        }
    );

    return { userId, accessToken, refreshToken, sessionId };
}

async function createProduct(stock: number): Promise<number> {
    const label = nextLabel("product");
    const [result] = await db.execute<ResultSetHeader>(
        `INSERT INTO product
            (sku, product_name, product_price, product_description, stock,
             product_category, fiscal_tax_label, is_active)
         VALUES (?, ?, '1000.00', 'Security test product', ?, 'tests', 'TEST', TRUE)`,
        [label.slice(0, 80), label.slice(0, 120), stock]
    );

    return result.insertId;
}

async function request(
    path: string,
    options: {
        method?: string;
        token?: string;
        cookie?: string;
        body?: unknown;
        headers?: Record<string, string>;
        rawBody?: string;
    } = {}
): Promise<{ response: Response; json: any }> {
    const headers: Record<string, string> = {
        ...(options.headers ?? {})
    };

    if (options.token) headers.authorization = `Bearer ${options.token}`;
    if (options.cookie) headers.cookie = options.cookie;

    let body: BodyInit | undefined;

    if (options.rawBody !== undefined) {
        body = options.rawBody;
    } else if (options.body !== undefined) {
        headers["content-type"] = "application/json";
        body = JSON.stringify(options.body);
    }

    const response = await fetch(`${BASE_URL}${path}`, {
        method: options.method ?? "GET",
        headers,
        body
    });

    const text = await response.text();
    let json: any = null;

    if (text) {
        try {
            json = JSON.parse(text);
        } catch {
            json = text;
        }
    }

    return { response, json };
}

function checkoutBody(
    productId: number,
    paymentMethod: "card" | "cash" = "card",
    quantity = 1,
    items?: Array<{ productId: number; quantity: number }>
): Record<string, unknown> {
    return {
        items: items ?? [{ productId, quantity }],
        paymentMethod,
        shippingMethod: "store",
        customerName: "Security Test",
        customerEmail: "buyer@test.invalid",
        customerPhone: "+381601234567",
        countryCode: "RS",
        termsAccepted: true
    };
}

async function createOrder(
    identity: SeededIdentity,
    productId: number,
    paymentMethod: "card" | "cash" = "card",
    bodyOverride?: Record<string, unknown>
): Promise<{ status: number; json: any }> {
    const key = `checkout-${randomUUID()}`;
    const result = await request("/api/orders", {
        method: "POST",
        token: identity.accessToken,
        headers: { "idempotency-key": key },
        body: bodyOverride ?? checkoutBody(productId, paymentMethod)
    });

    return { status: result.response.status, json: result.json };
}

before(async () => {
    if (!enabled) return;

    passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);
    try { await setupDatabase(); await startApi(); } catch (error) { console.error("SETUP_ERROR", error); throw error; }
});

after(async () => {
    if (!enabled) return;

    if (serverProcess && serverProcess.exitCode === null) {
        serverProcess.kill("SIGTERM");
        await new Promise((resolveWait) => setTimeout(resolveWait, 300));
    }

    if (db) await db.end();

    if (adminConnection) {
        await adminConnection.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
        await adminConnection.end();
    }
});

function orderReads(id: number): string[] {
    return [`/api/orders/${id}`, `/api/shipping/orders/${id}`, `/api/fiscal/orders/${id}`, `/api/refunds/orders/${id}`];
}
function guestBody(productId: number): Record<string, unknown> {
    return {...checkoutBody(productId, "cash"), customerEmail: `${randomUUID()}@test.invalid`,
        customerPhone: "+3816" + randomBytes(4).readUInt32BE(0).toString().padStart(8, "0").slice(0, 8)};
}
function guestCheckout(body: Record<string, unknown>, key = `fix-${randomUUID()}`) {
    return request("/api/orders", {method: "POST", headers: {"idempotency-key": key}, body});
}
async function state(orderId: number, productId: number) {
    const [rows] = await db.query<RowDataPacket[]>(
        "SELECT o.status, p.stock FROM orders o JOIN product p ON p.product_id = ? WHERE o.order_id = ?",
        [productId, orderId]);
    return rows[0];
}
async function until(check: () => Promise<boolean>, message: string, timeout = 8000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
        if (await check()) return;
        await new Promise(r => setTimeout(r, 50));
    }
    assert.fail(message);
}
async function financialBody(admin: SeededIdentity) {
    const recoveryCode = randomBytes(6).toString("hex").toUpperCase();
    await db.execute("INSERT INTO mfa_recovery_codes (user_id, code_hash) VALUES (?, ?)", [admin.userId, sha256(recoveryCode)]);
    return {password: TEST_PASSWORD, recoveryCode};
}
securityTest("API database sessions are forced to UTC", async () => {
    const checks = await Promise.all(
        Array.from({length: 12}, () => request("/api/health"))
    );

    for (const {response, json} of checks) {
        assert.equal(response.status, 200);
        assert.equal(json.databaseTimeZone, "+00:00");
    }
});

securityTest("admin without MFA cannot use customer-facing commerce routes", async () => {
    const owner = await createIdentity(), admin = await createIdentity("admin", false);
    const created = await createOrder(owner, await createProduct(5), "cash");
    assert.equal(created.status, 201);
    for (const path of [...orderReads(created.json.order.id), `/api/payments/orders/${created.json.order.id}`, "/api/admin/orders"]) {
        assert.equal((await request(path, {token: admin.accessToken})).response.status, 403, path);
    }
    // MFA setup must remain reachable through account authentication.
    assert.equal((await request("/api/auth/me", {token: admin.accessToken})).response.status, 200);
});
securityTest("revoked admin and customer sessions stop immediately, including optional checkout authentication", async () => {
    const owner = await createIdentity(), admin = await createIdentity("admin");
    const productId = await createProduct(5), order = await createOrder(owner, productId, "cash");
    await db.execute("UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id IN (?, ?)", [owner.userId, admin.userId]);
    for (const identity of [owner, admin]) {
        for (const path of orderReads(order.json.order.id)) {
            assert.equal((await request(path, {token: identity.accessToken})).response.status, 401, path);
        }
        assert.equal((await createOrder(identity, productId, "cash")).status, 401);
    }
});
securityTest("role changes, account deactivation, session expiry and live MFA removal revoke access", async () => {
    const owner = await createIdentity(), order = await createOrder(owner, await createProduct(5), "cash");
    for (const change of ["role", "disabled", "expired", "mfa"] as const) {
        const admin = await createIdentity("admin");
        if (change === "role") await db.execute("UPDATE users SET role = 'user' WHERE user_id = ?", [admin.userId]);
        if (change === "disabled") await db.execute("UPDATE users SET is_active = FALSE WHERE user_id = ?", [admin.userId]);
        if (change === "expired") await db.execute("UPDATE user_sessions SET expires_at = DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 MINUTE) WHERE session_id = ?", [admin.sessionId]);
        if (change === "mfa") await db.execute("UPDATE users SET mfa_enabled = FALSE WHERE user_id = ?", [admin.userId]);
        for (const path of orderReads(order.json.order.id)) {
            assert.equal((await request(path, {token: admin.accessToken})).response.status, change === "mfa" ? 403 : 401, change + path);
        }
    }
});
securityTest("valid owners and MFA admins retain access; other customers do not", async () => {
    const owner = await createIdentity(), admin = await createIdentity("admin"), other = await createIdentity();
    const order = await createOrder(owner, await createProduct(5), "cash");
    for (const path of orderReads(order.json.order.id)) {
        for (const identity of [owner, admin]) assert.equal((await request(path, {token: identity.accessToken})).response.status, 200, path);
        assert.equal((await request(path, {token: other.accessToken})).response.status, 404, path);
    }
});
securityTest("inactive products remain hidden publicly but are editable through admin detail routes", async () => {
    const productId = await createProduct(7);
    const admin = await createIdentity("admin");
    const customer = await createIdentity();

    await db.execute(
        "UPDATE product SET is_active = FALSE WHERE product_id = ?",
        [productId]
    );

    assert.equal(
        (await request(`/api/products/${productId}`)).response.status,
        404
    );
    assert.equal(
        (await request(`/api/products/${productId}/images`)).response.status,
        404
    );

    for (const path of [
        `/api/admin/products/${productId}`,
        `/api/admin/products/${productId}/images`
    ]) {
        assert.equal(
            (await request(path, { token: customer.accessToken })).response.status,
            403,
            path
        );
        assert.equal(
            (await request(path, { token: admin.accessToken })).response.status,
            200,
            path
        );
    }

    const detail = await request(`/api/admin/products/${productId}`, {
        token: admin.accessToken
    });
    assert.equal(detail.json.product.id, productId);
    assert.equal(detail.json.product.isActive, false);

    const images = await request(`/api/admin/products/${productId}/images`, {
        token: admin.accessToken
    });
    assert.deepEqual(images.json.images, []);
});

securityTest("eight simultaneous guest checkouts admit exactly three temporary reservations", async () => {
    const productId = await createProduct(30), body = guestBody(productId);
    const results = await Promise.all(Array.from({length: 8}, () => guestCheckout(body)));
    assert.deepEqual(results.map(r => r.response.status).sort(), [201,201,201,429,429,429,429,429]);
    const [rows] = await db.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS total, SUM(o.status = 'pending' AND o.cod_confirmation_expires_at IS NOT NULL
          AND o.cod_confirmed_at IS NULL AND r.status = 'active' AND r.consumed_at IS NULL) AS temporary
         FROM orders o JOIN inventory_reservations r ON r.order_id = o.order_id WHERE o.customer_email = ?`, [body.customerEmail]);
    assert.equal(Number(rows[0].total), 3); assert.equal(Number(rows[0].temporary), 3);
    const [products] = await db.query<RowDataPacket[]>("SELECT stock FROM product WHERE product_id = ?", [productId]);
    assert.equal(products[0].stock, 27);
});
securityTest("guest cap applies independently to shared email or shared phone", async () => {
    for (const sharedField of ["customerEmail", "customerPhone"]) {
        const productId = await createProduct(10), base = guestBody(productId);
        const results = await Promise.all(Array.from({length: 5}, () => guestCheckout({...guestBody(productId), [sharedField]: base[sharedField]})));
        assert.deepEqual(results.map(r => r.response.status).sort(), [201,201,201,429,429], sharedField);
    }
});
securityTest("concurrent guest retries reuse one order and reserve stock once", async () => {
    const productId = await createProduct(5), body = guestBody(productId), key = `retry-${randomUUID()}`;
    const results = await Promise.all(Array.from({length: 8}, () => guestCheckout(body, key)));
    assert.ok(results.every(r => r.response.status === 201), JSON.stringify(results.map(r => r.json)));
    assert.equal(new Set(results.map(r => r.json.order.id)).size, 1);
    assert.equal((await state(results[0].json.order.id, productId)).stock, 4);
});
securityTest("guest confirmation consumes the reservation and queues approval exactly once", async () => {
    const productId = await createProduct(5), created = await guestCheckout(guestBody(productId));
    assert.equal(created.response.status, 201);
    const order = created.json.order, admin = await createIdentity("admin");
    const [before] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM email_outbox WHERE dedupe_key = ?", [`order-approved/${order.orderNumber}`]);
    assert.equal(Number(before[0].total), 0);
    for (let i = 0; i < 2; i++) {
        assert.equal((await request(`/api/orders/admin/${order.id}/confirm-cod`, {method: "PATCH", token: admin.accessToken})).response.status, 204);
    }
    assert.equal((await state(order.id, productId)).status, "processing");
    const [reservations] = await db.query<RowDataPacket[]>("SELECT status FROM inventory_reservations WHERE order_id = ?", [order.id]);
    assert.equal(reservations[0].status, "consumed");
    const [emails] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM email_outbox WHERE dedupe_key = ?", [`order-approved/${order.orderNumber}`]);
    assert.equal(Number(emails[0].total), 1); assert.equal((await state(order.id, productId)).stock, 4);
});
securityTest("expired unconfirmed guest reservation is cancelled and stock is returned", async () => {
    const productId = await createProduct(5), created = await guestCheckout(guestBody(productId));
    assert.equal(created.response.status, 201);
    const orderId = created.json.order.id;
    await db.execute("UPDATE inventory_reservations SET expires_at = DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 MINUTE) WHERE order_id = ?", [orderId]);
    await until(async () => (await state(orderId, productId)).status === "cancelled", "Cleanup did not cancel expired guest reservation");
    assert.equal((await state(orderId, productId)).stock, 5);
    const admin = await createIdentity("admin");
    assert.equal((await request(`/api/orders/admin/${orderId}/confirm-cod`, {method: "PATCH", token: admin.accessToken})).response.status, 409);
    assert.equal((await state(orderId, productId)).stock, 5);
});
securityTest("cancellation winning the row lock prevents pickup completion from resurrecting the order", async () => {
    const customer = await createIdentity(), admin = await createIdentity("admin"), productId = await createProduct(5);
    const created = await createOrder(customer, productId, "cash"), orderId = created.json.order.id;
    const body = await financialBody(admin);
    const blocker = await mysql.createConnection({host: DB_HOST, port: DB_PORT, user: DB_USER, password: DB_PASSWORD, database: DB_NAME});
    await blocker.beginTransaction();
    await blocker.query("SELECT stock FROM product WHERE product_id = ? FOR UPDATE", [productId]);
    const waitForLock = async (table: string) => until(async () => {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT COUNT(*) AS total FROM performance_schema.data_lock_waits w
             JOIN performance_schema.data_locks l ON l.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
             WHERE l.OBJECT_SCHEMA = ? AND l.OBJECT_NAME = ?`, [DB_NAME, table]);
        return Number(rows[0].total) > 0;
    }, `Expected waiting lock on ${table}`);
    try {
        const cancelled = request(`/api/orders/admin/${orderId}/cancel`, {method: "PATCH", token: admin.accessToken, body});
        await waitForLock("product");
        const completed = request(`/api/orders/admin/${orderId}/status`, {method: "PATCH", token: admin.accessToken, body: {status: "delivered"}});
        await waitForLock("orders");
        await blocker.commit();
        const results = await Promise.all([cancelled, completed]);
        assert.deepEqual(results.map(r => r.response.status), [204, 409]);
        const final = await state(orderId, productId);
        assert.equal(final.status, "cancelled"); assert.equal(final.stock, 5);
        const [emails] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM email_outbox WHERE dedupe_key = ?", [`order-status/${created.json.order.orderNumber}/delivered`]);
        assert.equal(Number(emails[0].total), 0);
    } finally {await blocker.rollback(); await blocker.end();}
});
securityTest("completed pickup cannot later be cancelled or restore sold stock", async () => {
    const customer = await createIdentity(), admin = await createIdentity("admin"), productId = await createProduct(5);
    const created = await createOrder(customer, productId, "cash"), orderId = created.json.order.id;
    assert.equal((await request(`/api/orders/admin/${orderId}/status`, {method: "PATCH", token: admin.accessToken, body: {status: "delivered"}})).response.status, 204);
    assert.equal((await request(`/api/orders/admin/${orderId}/cancel`, {method: "PATCH", token: admin.accessToken, body: await financialBody(admin)})).response.status, 409);
    const final = await state(orderId, productId);
    assert.equal(final.status, "delivered"); assert.equal(final.stock, 4);
});

securityTest("email worker repairs missing fiscal and refund email obligations", async () => {
    const customer = await createIdentity();
    const created = await createOrder(
        customer,
        await createProduct(5),
        "cash"
    );
    assert.equal(created.status, 201);

    const orderId = Number(created.json.order.id);
    const orderNumber = String(created.json.order.orderNumber);
    const fiscalNumber = `TEST-FISCAL-${randomUUID()}`;
    const fiscalKey = `fiscal-receipt/${orderNumber}/${fiscalNumber}`;

    await db.query(
        `INSERT INTO fiscal_receipts
         (order_id, provider, receipt_type, idempotency_key, external_id,
          fiscal_number, receipt_url, amount, currency, status, issued_at)
         VALUES (?, 'mock', 'sale', ?, ?, ?, ?, 100.00, 'RSD', 'issued', CURRENT_TIMESTAMP)`,
        [
            orderId,
            `repair-sale-${randomUUID()}`,
            `external-${randomUUID()}`,
            fiscalNumber,
            "https://example.invalid/fiscal-receipt"
        ]
    );

    const [payment] = await db.query<ResultSetHeader>(
        `INSERT INTO payments
         (order_id, provider, idempotency_key, amount, currency, status, paid_at)
         VALUES (?, 'cash', ?, 100.00, 'RSD', 'paid', CURRENT_TIMESTAMP)`,
        [orderId, `repair-payment-${randomUUID()}`]
    );
    const [refund] = await db.query<ResultSetHeader>(
        `INSERT INTO refunds
         (payment_id, idempotency_key, provider_request_id, operation,
          execution_mode, fiscalization_required, items_amount, shipping_amount,
          amount, currency, status, completed_at)
         VALUES (?, ?, ?, 'return', 'manual', FALSE, 100.00, 0.00,
                 100.00, 'RSD', 'succeeded', CURRENT_TIMESTAMP)`,
        [payment.insertId, `repair-refund-${randomUUID()}`, randomUUID()]
    );
    const refundKey = `refund-succeeded/${orderNumber}/${refund.insertId}`;

    // Model the exact failure mode: the durable business rows exist, but the
    // corresponding email_outbox INSERT never made it to the database.
    await db.query(
        "DELETE FROM email_outbox WHERE dedupe_key IN (?, ?)",
        [fiscalKey, refundKey]
    );

    await until(async () => {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT dedupe_key, COUNT(*) AS total
             FROM email_outbox
             WHERE dedupe_key IN (?, ?)
             GROUP BY dedupe_key`,
            [fiscalKey, refundKey]
        );
        const counts = new Map(
            rows.map((row) => [String(row.dedupe_key), Number(row.total)])
        );
        return counts.get(fiscalKey) === 1 && counts.get(refundKey) === 1;
    }, "Email obligation repair did not recreate missing outbox rows", 12_000);

    const [rows] = await db.query<RowDataPacket[]>(
        `SELECT dedupe_key, COUNT(*) AS total
         FROM email_outbox
         WHERE dedupe_key IN (?, ?)
         GROUP BY dedupe_key`,
        [fiscalKey, refundKey]
    );
    assert.deepEqual(
        rows.map((row) => [String(row.dedupe_key), Number(row.total)]).sort(),
        [[fiscalKey, 1], [refundKey, 1]].sort()
    );
});

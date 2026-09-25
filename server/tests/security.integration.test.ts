import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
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

if (!/^[A-Za-z0-9_]+_security_test$/.test(DB_NAME)) {
    throw new Error("TEST_DB_NAME must contain only letters, digits and underscores and end in _security_test.");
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

type PaymentRow = RowDataPacket & {
    payment_id: number;
    provider_payment_id: string;
    provider_order_reference: string;
    amount: string;
    currency: string;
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
    const command = process.execPath;
    const args = ['--import', 'tsx', 'src/index.ts'];

    serverProcess = spawn(
        command,
        args,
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
                CARD_PAYMENTS_ENABLED: "true",
                PAYMENT_WEBHOOK_SECRET,
                TERMS_VERSION: "security-test",
                EMAIL_PROVIDER: "console",
                FISCAL_PROVIDER: "mock",
                SHIPPING_PROVIDER: "manual",
                STORAGE_PROVIDER: "disabled",
                RESERVATION_CLEANUP_INTERVAL_SECONDS: "3600",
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

async function startPayment(
    identity: SeededIdentity,
    orderId: number
): Promise<PaymentRow> {
    const response = await request(`/api/payments/orders/${orderId}/checkout`, {
        method: "POST",
        token: identity.accessToken,
        headers: { "idempotency-key": `payment-${randomUUID()}` }
    });

    assert.equal(response.response.status, 200, JSON.stringify(response.json));

    const [rows] = await db.execute<PaymentRow[]>(
        `SELECT payment_id, provider_payment_id, provider_order_reference, amount, currency
         FROM payments
         WHERE order_id = ?
         ORDER BY payment_id DESC
         LIMIT 1`,
        [orderId]
    );

    assert.equal(rows.length, 1);
    return rows[0];
}

async function sendPaidWebhook(
    payment: PaymentRow,
    eventId: string
): Promise<{ response: Response; json: any }> {
    const rawBody = JSON.stringify({
        eventId,
        providerPaymentId: payment.provider_payment_id,
        orderReference: payment.provider_order_reference,
        status: "paid",
        amount: payment.amount,
        currency: payment.currency
    });

    const signature = createHmac("sha256", PAYMENT_WEBHOOK_SECRET)
        .update(rawBody)
        .digest("hex");

    return request("/api/payments/webhook", {
        method: "POST",
        rawBody,
        headers: {
            "content-type": "application/json",
            "x-angling-signature": signature
        }
    });
}

before(async () => {
    if (!enabled) return;

    passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);
    await setupDatabase();
    await startApi();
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

securityTest("cross-user order IDOR is blocked", async () => {
    const owner = await createIdentity();
    const stranger = await createIdentity();
    const productId = await createProduct(3);
    const created = await createOrder(owner, productId);

    assert.equal(created.status, 201, JSON.stringify(created.json));
    const orderId = Number(created.json.order.id);

    const read = await request(`/api/orders/${orderId}`, {
        token: stranger.accessToken
    });

    assert.equal(read.response.status, 404);
});

securityTest("two parallel refresh requests cannot both rotate the same token", async () => {
    const identity = await createIdentity();
    const cookie = `refresh_token=${encodeURIComponent(identity.refreshToken)}`;

    const [first, second] = await Promise.all([
        request("/api/auth/refresh", { method: "POST", cookie }),
        request("/api/auth/refresh", { method: "POST", cookie })
    ]);

    const statuses = [first.response.status, second.response.status].sort();
    assert.deepEqual(statuses, [200, 401]);

    const [rows] = await db.execute<(RowDataPacket & {
        revoked_at: Date | null;
        revoked_reason: string | null;
    })[]>(
        `SELECT revoked_at, revoked_reason
         FROM user_sessions
         WHERE session_id = ?`,
        [identity.sessionId]
    );

    assert.ok(rows[0].revoked_at);
    assert.equal(rows[0].revoked_reason, "refresh_replay");
});

securityTest("50 concurrent checkouts cannot oversell one product", async () => {
    const productId = await createProduct(10);
    const identities = await Promise.all(
        Array.from({ length: 50 }, () => createIdentity())
    );

    const results = await Promise.all(
        identities.map((identity) => createOrder(identity, productId))
    );

    const successful = results.filter((result) => result.status === 201).length;
    assert.equal(successful, 10);
    assert.ok(results.every((result) => result.status === 201 || result.status === 409));

    const [rows] = await db.execute<(RowDataPacket & { stock: number })[]>(
        `SELECT stock FROM product WHERE product_id = ?`,
        [productId]
    );
    assert.equal(Number(rows[0].stock), 0);
});

securityTest("duplicate product lines cannot bypass stock checks", async () => {
    const identity = await createIdentity();
    const productId = await createProduct(10);

    const created = await createOrder(
        identity,
        productId,
        "card",
        checkoutBody(productId, "card", 1, [
            { productId, quantity: 6 },
            { productId, quantity: 6 }
        ])
    );

    assert.equal(created.status, 409);

    const [rows] = await db.execute<(RowDataPacket & { stock: number })[]>(
        `SELECT stock FROM product WHERE product_id = ?`,
        [productId]
    );
    assert.equal(Number(rows[0].stock), 10);
});

securityTest("duplicate product lines cannot bypass the per-product quantity cap", async () => {
    const identity = await createIdentity();
    const productId = await createProduct(2000);

    const created = await createOrder(
        identity,
        productId,
        "card",
        checkoutBody(productId, "card", 1, [
            { productId, quantity: 600 },
            { productId, quantity: 600 }
        ])
    );

    assert.equal(created.status, 400);

    const [rows] = await db.execute<(RowDataPacket & { stock: number })[]>(
        `SELECT stock FROM product WHERE product_id = ?`,
        [productId]
    );
    assert.equal(Number(rows[0].stock), 2000);
});

securityTest("payment webhook replay is idempotent", async () => {
    const identity = await createIdentity();
    const productId = await createProduct(2);
    const created = await createOrder(identity, productId);
    assert.equal(created.status, 201, JSON.stringify(created.json));

    const orderId = Number(created.json.order.id);
    const payment = await startPayment(identity, orderId);
    const eventId = `security_event_${randomUUID()}`;

    const first = await sendPaidWebhook(payment, eventId);
    const second = await sendPaidWebhook(payment, eventId);

    assert.equal(first.response.status, 200, JSON.stringify(first.json));
    assert.equal(first.json.duplicate, false);
    assert.equal(second.response.status, 200, JSON.stringify(second.json));
    assert.equal(second.json.duplicate, true);

    const [rows] = await db.execute<(RowDataPacket & { total: number })[]>(
        `SELECT COUNT(*) AS total
         FROM payment_webhook_events
         WHERE provider = 'mock' AND provider_event_id = ?`,
        [eventId]
    );
    assert.equal(Number(rows[0].total), 1);
});

securityTest("late paid webhook after released stock creates persistent reconciliation", async () => {
    const identity = await createIdentity();
    const productId = await createProduct(1);
    const created = await createOrder(identity, productId);
    assert.equal(created.status, 201, JSON.stringify(created.json));

    const orderId = Number(created.json.order.id);
    const payment = await startPayment(identity, orderId);

    // Simulate the cleanup worker winning before the provider's late success.
    await db.beginTransaction();
    try {
        await db.execute(
            `UPDATE product SET stock = stock + 1 WHERE product_id = ?`,
            [productId]
        );
        await db.execute(
            `UPDATE inventory_reservations
             SET status = 'expired', released_at = CURRENT_TIMESTAMP,
                 release_reason = 'payment_timeout'
             WHERE order_id = ? AND status = 'active'`,
            [orderId]
        );
        await db.execute(
            `UPDATE orders SET payment_status = 'failed' WHERE order_id = ?`,
            [orderId]
        );
        await db.commit();
    } catch (error) {
        await db.rollback();
        throw error;
    }

    const paid = await sendPaidWebhook(payment, `late_${randomUUID()}`);
    assert.equal(paid.response.status, 200, JSON.stringify(paid.json));
    assert.equal(paid.json.outcome, "requires_refund");

    const [jobs] = await db.execute<(RowDataPacket & {
        status: string;
        reason: string;
    })[]>(
        `SELECT status, reason
         FROM payment_reconciliation_jobs
         WHERE payment_id = ?`,
        [payment.payment_id]
    );

    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].status, "pending");
    assert.equal(jobs[0].reason, "late_payment_stock_released");
});

securityTest("COD order spam is capped and confirmed COD stock remains consumed until cancellation", async () => {
    const identity = await createIdentity();
    const productId = await createProduct(10);
    const statuses: number[] = [];

    for (let index = 0; index < 4; index += 1) {
        const created = await createOrder(identity, productId, "cash");
        statuses.push(created.status);
    }

    assert.deepEqual(statuses, [201, 201, 201, 429]);

    const [orders] = await db.execute<(RowDataPacket & {
        total: number;
        expiring: number;
    })[]>(
        `SELECT
            COUNT(*) AS total,
            SUM(cod_confirmation_expires_at IS NOT NULL) AS expiring
         FROM orders
         WHERE user_id = ? AND payment_method = 'cash' AND status = 'processing'`,
        [identity.userId]
    );

    assert.equal(Number(orders[0].total), 3);
    assert.equal(Number(orders[0].expiring), 0);

    const [reservations] = await db.execute<(RowDataPacket & { total: number })[]>(
        `SELECT COUNT(*) AS total
         FROM inventory_reservations
         WHERE order_id IN (
             SELECT order_id FROM orders WHERE user_id = ? AND payment_method = 'cash'
         )
           AND reservation_type = 'cod_confirmation'
           AND status = 'consumed'`,
        [identity.userId]
    );
    assert.equal(Number(reservations[0].total), 3);
});

securityTest("admin downgrade and session revocation take effect immediately", async () => {
    const admin = await createIdentity("admin", true);

    const initial = await request("/api/admin/dashboard", {
        token: admin.accessToken
    });
    assert.equal(initial.response.status, 200, JSON.stringify(initial.json));

    await db.execute(`UPDATE users SET role = 'user' WHERE user_id = ?`, [admin.userId]);

    const downgraded = await request("/api/admin/dashboard", {
        token: admin.accessToken
    });
    assert.equal(downgraded.response.status, 401);

    await db.execute(`UPDATE users SET role = 'admin' WHERE user_id = ?`, [admin.userId]);
    await db.execute(
        `UPDATE user_sessions
         SET revoked_at = CURRENT_TIMESTAMP, revoked_reason = 'security_test'
         WHERE session_id = ?`,
        [admin.sessionId]
    );

    const revoked = await request("/api/admin/dashboard", {
        token: admin.accessToken
    });
    assert.equal(revoked.response.status, 401);
});

securityTest("admin product save rejects stale stock and does not restore sold quantity", async () => {
    const admin = await createIdentity("admin", true);
    const productId = await createProduct(10);
    const [before] = await db.execute<(RowDataPacket & { product_name: string })[]>(
        `SELECT product_name FROM product WHERE product_id = ?`,
        [productId]
    );

    // The editor originally loaded 10, then a checkout consumed two units.
    await db.execute(`UPDATE product SET stock = 8 WHERE product_id = ?`, [productId]);

    const stale = await request(`/api/products/${productId}`, {
        method: "PATCH",
        token: admin.accessToken,
        body: { name: "Stale editor name", stock: 12, expectedStock: 10 }
    });
    assert.equal(stale.response.status, 409, JSON.stringify(stale.json));

    const [afterConflict] = await db.execute<(RowDataPacket & { stock: number; product_name: string })[]>(
        `SELECT stock, product_name FROM product WHERE product_id = ?`,
        [productId]
    );
    assert.equal(Number(afterConflict[0].stock), 8);
    assert.equal(afterConflict[0].product_name, before[0].product_name);

    const fresh = await request(`/api/products/${productId}`, {
        method: "PATCH",
        token: admin.accessToken,
        body: { name: "Fresh editor name", stock: 12, expectedStock: 8 }
    });
    assert.equal(fresh.response.status, 200, JSON.stringify(fresh.json));

    const [afterFreshUpdate] = await db.execute<(RowDataPacket & { stock: number; product_name: string })[]>(
        `SELECT stock, product_name FROM product WHERE product_id = ?`,
        [productId]
    );
    assert.equal(Number(afterFreshUpdate[0].stock), 12);
    assert.equal(afterFreshUpdate[0].product_name, "Fresh editor name");
});

securityTest("variant metadata save preserves concurrent stock and stale stock edits return 409", async () => {
    const admin = await createIdentity("admin", true);
    const productId = await createProduct(20);
    const label = nextLabel("variant");
    const [created] = await db.execute<ResultSetHeader>(
        `INSERT INTO product_variants
            (product_id, sku, aroma, size_label, package_label, price, stock, is_active, sort_order)
         VALUES (?, ?, 'test', '8mm', '50g', '1000.00', 10, TRUE, 0)`,
        [productId, label.slice(0, 80)]
    );
    const variantId = created.insertId;

    // Simulate stock consumption after the editor loaded the variant at 10.
    await db.execute(`UPDATE product_variants SET stock = 8 WHERE variant_id = ?`, [variantId]);

    const metadataOnly = await request(`/api/products/${productId}/variants/${variantId}`, {
        method: "PATCH",
        token: admin.accessToken,
        body: { price: "1100.00" }
    });
    assert.equal(metadataOnly.response.status, 200, JSON.stringify(metadataOnly.json));

    const [afterMetadata] = await db.execute<(RowDataPacket & { stock: number; price: string })[]>(
        `SELECT stock, price FROM product_variants WHERE variant_id = ?`,
        [variantId]
    );
    assert.equal(Number(afterMetadata[0].stock), 8);
    assert.equal(String(afterMetadata[0].price), "1100.00");

    // A second stock change makes the editor's expected value stale.
    await db.execute(`UPDATE product_variants SET stock = 7 WHERE variant_id = ?`, [variantId]);
    const staleStock = await request(`/api/products/${productId}/variants/${variantId}`, {
        method: "PATCH",
        token: admin.accessToken,
        body: { stock: 12, expectedStock: 8 }
    });
    assert.equal(staleStock.response.status, 409, JSON.stringify(staleStock.json));

    const [afterConflict] = await db.execute<(RowDataPacket & { stock: number })[]>(
        `SELECT stock FROM product_variants WHERE variant_id = ?`,
        [variantId]
    );
    assert.equal(Number(afterConflict[0].stock), 7);
});

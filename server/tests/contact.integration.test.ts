import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { resolve } from "node:path";
import test, { after, before } from "node:test";
import mysql, {
    Connection,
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

let adminConnection: Connection;
let db: Connection;
let serverProcess: ChildProcessWithoutNullStreams;
let processOutput = "";
let captureDirectory = "";
let captureFile = "";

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
    // Exercise an existing database with the OLD template constraint.
    const schema = rawSchema.replace("            'contact_message',\n", "").replaceAll("AnglingMaster", DB_NAME);
    await adminConnection.query(schema);
    const migration = await readFile(resolve(process.cwd(), "../db/migrations/2026-09-23-add-contact-email.sql"), "utf8");
    await adminConnection.query(migration);
    await adminConnection.query(migration); // Safe to rerun.

    db = await mysql.createConnection({
        host: DB_HOST,
        port: DB_PORT,
        user: DB_USER,
        password: DB_PASSWORD,
        database: DB_NAME
    });
}

async function startApi(overrides: NodeJS.ProcessEnv = {}): Promise<void> {
    serverProcess = spawn(
        process.execPath,
        ["--import", "tsx", "--import", resolve("tests/helpers/contact-email-provider.mjs"), "src/index.ts"],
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
                EMAIL_PROVIDER: "resend",
                RESEND_API_KEY: `re_${randomBytes(32).toString("hex")}`,
                EMAIL_FROM: "AnglingMaster <sender@test.invalid>",
                EMAIL_REPLY_TO: "support@test.invalid",
                CONTACT_NOTIFICATION_EMAIL: "inbox@test.invalid",
                ADMIN_ORDER_NOTIFICATION_EMAIL: "orders@test.invalid",
                CONTACT_RATE_LIMIT_MAX: "30",
                TEST_EMAIL_CAPTURE: captureFile,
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
                RATE_LIMIT_MAX_BUCKETS: "20000",
                ...overrides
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

before(async () => {
    if (!enabled) return;

    captureDirectory = await mkdtemp(resolve("tests/.contact-test-"));
    captureFile = resolve(captureDirectory, "mail.jsonl");
    try { await setupDatabase(); await startApi(); } catch (error) { console.error("SETUP_ERROR", error); throw error; }
});

after(async () => {
    if (!enabled) return;

    if (serverProcess && serverProcess.exitCode === null) {
        serverProcess.kill("SIGTERM");
        await new Promise((resolveWait) => setTimeout(resolveWait, 300));
    }

    if (captureDirectory) await rm(captureDirectory, {recursive: true, force: true});
    if (db) await db.end();

    if (adminConnection) {
        await adminConnection.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
        await adminConnection.end();
    }
});

const payload = {name: "Ana <Test>", email: "ana@test.invalid", phone: "+381 60 1234567", message: "Pitanje o proizvodu.\n<script>alert('x')</script>", website: ""};
const post = (body: unknown = payload, key = `contact-${randomUUID()}`, extraHeaders: Record<string, string> = {}) => request("/api/contact", {
    method: "POST", headers: {"idempotency-key": key, ...extraHeaders}, body
});
async function count(): Promise<number> {
    const [rows] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM email_outbox WHERE template = 'contact_message'");
    return Number(rows[0].total);
}
async function stopApi(): Promise<void> {
    if (serverProcess.exitCode !== null) return;
    const stopped = new Promise<void>(resolveDone => serverProcess.once("exit", () => resolveDone()));
    serverProcess.kill("SIGTERM");
    await stopped;
}
securityTest("contact message reaches the worker and configured provider recipient with sender Reply-To", async () => {
    const result = await post(); assert.equal(result.response.status, 202, JSON.stringify(result.json));
    const [rows] = await db.query<RowDataPacket[]>("SELECT encrypted_payload FROM email_outbox WHERE template = 'contact_message'");
    assert.equal(rows.length, 1); assert.ok(!rows[0].encrypted_payload.includes(payload.email));
    const deadline = Date.now() + 9000;
    let messages: any[] = [];
    while (Date.now() < deadline) {
        try { messages = (await readFile(captureFile, "utf8")).trim().split("\n").map(line => JSON.parse(line)); } catch {}
        if (messages.length) break;
        await new Promise(r => setTimeout(r, 50));
    }
    assert.equal(messages.length, 1);
    const sent = messages[0].body;
    assert.deepEqual(sent.to, ["inbox@test.invalid"]);
    assert.equal(sent.from, "AnglingMaster <sender@test.invalid>");
    assert.equal(sent.reply_to, payload.email);
    assert.ok(sent.text.includes(payload.message)); assert.ok(sent.text.includes(payload.phone));
    assert.ok(sent.html.includes("&lt;script&gt;")); assert.ok(!sent.html.includes("<script>"));
    assert.ok(sent.html.includes("Ana &lt;Test&gt;"));
});
securityTest("identical concurrent retries queue one message", async () => {
    const before = await count(), key = `retry-${randomUUID()}`;
    const results = await Promise.all(Array.from({length: 5}, () => post(payload, key)));
    assert.ok(results.every(result => result.response.status === 202)); assert.equal(await count(), before + 1);
});
securityTest("invalid fields, recipient injection and email-header injection are rejected", async () => {
    const before = await count();
    for (const invalid of [{...payload, name: " "}, {...payload, message: "short"}, {...payload, message: "a".repeat(5001)}, {...payload, email: "a@test.invalid\r\nBcc: victim@test.invalid"}, {...payload, name: "Ana\r\nBcc: test"}, {...payload, to: "victim@test.invalid"}, {...payload, phone: ["123456"]}]) {
        assert.equal((await post(invalid)).response.status, 400);
    }
    assert.equal(await count(), before);
});
securityTest("honeypot is accepted silently without sending; foreign browser origin is rejected", async () => {
    const before = await count();
    assert.equal((await post({...payload, website: "https://bot.test"})).response.status, 202);
    assert.equal((await post(payload, `origin-${randomUUID()}`, {origin: "https://foreign.test"})).response.status, 403);
    assert.equal(await count(), before);
});
securityTest("outbox storage failure never returns a success response", async () => {
    await db.query("RENAME TABLE email_outbox TO contact_test_outbox_backup");
    try { assert.equal((await post()).response.status, 500); }
    finally { await db.query("RENAME TABLE contact_test_outbox_backup TO email_outbox"); }
});
securityTest("contact route has an independent IP rate limit", async () => {
    let status = 0;
    for (let i = 0; i < 31; i++) {
        const result = await post({...payload, website: "bot"}); status = result.response.status;
        if (status === 429) { assert.ok(Number(result.response.headers.get("retry-after")) > 0); break; }
        assert.equal(status, 202);
    }
    assert.equal(status, 429);
});
securityTest("contact recipient falls back to the existing admin notification email", async () => {
    await stopApi(); await startApi({CONTACT_NOTIFICATION_EMAIL: ""});
    assert.equal((await post()).response.status, 202);
    const [rows] = await db.query<RowDataPacket[]>("SELECT recipient FROM email_outbox WHERE template = 'contact_message' ORDER BY email_outbox_id DESC LIMIT 1");
    assert.equal(rows[0].recipient, "orders@test.invalid");
});
securityTest("console provider or absent recipient cannot pretend to send a real email", async () => {
    const before = await count();
    await stopApi(); await startApi({EMAIL_PROVIDER: "console"});
    assert.equal((await post()).response.status, 503);
    await stopApi(); await startApi({CONTACT_NOTIFICATION_EMAIL: "", ADMIN_ORDER_NOTIFICATION_EMAIL: "", EMAIL_REPLY_TO: ""});
    assert.equal((await post()).response.status, 503);
    assert.equal(await count(), before);
});

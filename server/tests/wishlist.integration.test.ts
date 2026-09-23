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

securityTest("favorites require an active authenticated session", async () => {
    for (const [method, route, body] of [["GET", "/api/wishlist", undefined], ["PUT", "/api/wishlist/1", {accountId: 1}], ["DELETE", "/api/wishlist", {accountId: 1}], ["POST", "/api/wishlist/merge", {accountId: 1, productIds: []}]] as const) {
        assert.equal((await request(route, {method, body})).response.status, 401);
    }
    const user = await createIdentity();
    await db.query("UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE session_id = ?", [user.sessionId]);
    assert.equal((await request("/api/wishlist", {token: user.accessToken})).response.status, 401);
});

securityTest("add is idempotent, survives session changes and isolates accounts", async () => {
    const a = await createIdentity(), b = await createIdentity(), product = await createProduct(0);
    const results = await Promise.all(Array.from({length: 6}, () => request(`/api/wishlist/${product}`, {method: "PUT", token: a.accessToken, body: {accountId: a.userId}})));
    assert.ok(results.every(r => r.response.status === 200));
    const saved = await request("/api/wishlist", {token: a.accessToken});
    assert.deepEqual(saved.json.productIds, [product]);
    assert.equal(saved.response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual((await request(`/api/wishlist?userId=${a.userId}`, {token: b.accessToken})).json.productIds, []);
    assert.equal((await request(`/api/wishlist/${product}`, {method: "DELETE", token: b.accessToken, body: {accountId: a.userId}})).response.status, 409);
    assert.deepEqual((await request("/api/wishlist", {token: a.accessToken})).json.productIds, [product]);
    const migration = await readFile(resolve("../db/migrations/2026-09-23-add-wishlist.sql"), "utf8");
    await db.query(migration); await db.query(migration);
    assert.deepEqual((await request("/api/wishlist", {token: a.accessToken})).json.productIds, [product]);
    const newSession = randomUUID();
    await db.query("INSERT INTO user_sessions (session_id,user_id,refresh_token_hash,expires_at) VALUES (?,?,?,DATE_ADD(NOW(),INTERVAL 1 DAY))", [newSession,a.userId,sha256(randomUUID())]);
    const token = jwt.sign({userId:a.userId,role:"user",mfaEnabled:false,sessionId:newSession}, JWT_SECRET, {expiresIn:"15m",issuer:"anglingmaster-api",audience:"anglingmaster-web"});
    assert.deepEqual((await request("/api/wishlist", {token})).json.productIds,[product]);
});

securityTest("guest merge deduplicates and skips missing or inactive products", async () => {
    const user=await createIdentity(), a=await createProduct(5), b=await createProduct(0), hidden=await createProduct(2);
    await db.query("UPDATE product SET is_active=FALSE WHERE product_id=?",[hidden]);
    const merge=()=>request("/api/wishlist/merge",{method:"POST",token:user.accessToken,body:{accountId:user.userId,productIds:[a,a,b,hidden,4294967295]}});
    assert.equal((await merge()).response.status,200);
    assert.deepEqual(new Set((await merge()).json.productIds),new Set([a,b]));
    assert.equal((await request(`/api/wishlist/${hidden}`,{method:"PUT",token:user.accessToken,body:{accountId:user.userId}})).response.status,404);
    await db.query("DELETE FROM product WHERE product_id=?",[a]);
    assert.deepEqual((await request("/api/wishlist",{token:user.accessToken})).json.productIds,[b]);
    assert.equal((await request("/api/wishlist",{method:"DELETE",token:user.accessToken,body:{accountId:user.userId}})).response.status,200);
    assert.deepEqual((await request("/api/wishlist",{token:user.accessToken})).json.productIds,[]);
});

securityTest("invalid inputs and foreign origins cannot mutate favorites", async () => {
    const user=await createIdentity(), id=await createProduct(1);
    for (const bad of [0,-1,"1",1.5,null,{},4294967296]) {
        assert.equal((await request("/api/wishlist/merge",{method:"POST",token:user.accessToken,body:{accountId:user.userId,productIds:[bad]}})).response.status,400);
    }
    assert.equal((await request("/api/wishlist/merge",{method:"POST",token:user.accessToken,body:{accountId:user.userId,productIds:Array(201).fill(id)}})).response.status,400);
    for (const raw of ["0","-1","1.5","1e1","4294967296","1%20OR%201=1"]) {
        assert.equal((await request(`/api/wishlist/${raw}`,{method:"PUT",token:user.accessToken,body:{accountId:user.userId}})).response.status,400);
    }
    assert.equal((await request(`/api/wishlist/${id}`,{method:"PUT",token:user.accessToken,body:{accountId:user.userId,userId:999}})).response.status,400);
    assert.equal((await request(`/api/wishlist/${id}`,{method:"PUT",token:user.accessToken,headers:{origin:"https://foreign.invalid"},body:{accountId:user.userId}})).response.status,403);
    assert.equal((await request(`/api/wishlist/${id}`,{method:"PUT",token:user.accessToken,headers:{"content-type":"text/plain"},rawBody:JSON.stringify({accountId:user.userId})})).response.status,415);
    assert.deepEqual((await request("/api/wishlist",{token:user.accessToken})).json.productIds,[]);
});

securityTest("concurrent additions cannot exceed cap; merge reports retained guest items", async () => {
    const user=await createIdentity();
    const ids:number[]=[];
    for(let i=0;i<202;i++) ids.push(await createProduct(1));
    for(const id of ids.slice(0,199)) await db.query("INSERT INTO user_wishlist (user_id,product_id) VALUES (?,?)",[user.userId,id]);
    const results=await Promise.all(ids.slice(199,201).map(id=>request(`/api/wishlist/${id}`,{method:"PUT",token:user.accessToken,body:{accountId:user.userId}})));
    assert.deepEqual(results.map(r=>r.response.status).sort(),[200,409]);
    const merged=await request("/api/wishlist/merge",{method:"POST",token:user.accessToken,body:{accountId:user.userId,productIds:[ids[201]]}});
    assert.equal(merged.json.productIds.length,200);
    assert.deepEqual(merged.json.unmergedProductIds,[ids[201]]);
    const remove=()=>request(`/api/wishlist/${ids[0]}`,{method:"DELETE",token:user.accessToken,body:{accountId:user.userId}});
    assert.equal((await remove()).response.status,200);assert.equal((await remove()).response.status,200);
    assert.equal((await request("/api/wishlist",{token:user.accessToken})).json.productIds.length,199);
});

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

async function modules() {
    Object.assign(process.env,{NODE_ENV:'test',JWT_SECRET,DATA_ENCRYPTION_KEY,DB_USER,DB_PASSWORD,DB_NAME,DB_HOST,DB_PORT:String(DB_PORT),API_PUBLIC_URL:BASE_URL,TERMS_VERSION:'test',CLIENT_ORIGIN:'http://localhost:5173',PAYMENT_PROVIDER:'mock',EMAIL_PROVIDER:'console',FISCAL_PROVIDER:'mock',SHIPPING_PROVIDER:'manual',STORAGE_PROVIDER:'disabled'});
    const pool=mysql.createPool({host:DB_HOST,port:DB_PORT,user:DB_USER,password:DB_PASSWORD,database:DB_NAME,connectionLimit:6});
    return {pool,
      UserRepository:(await import('../src/Database/repositories/UserRepository')).UserRepository,
      AuthSessionRepository:(await import('../src/Database/repositories/AuthSessionRepository')).AuthSessionRepository,
      UserService:(await import('../src/Services/UserService')).UserService,
      MfaService:(await import('../src/Services/MfaService')).MfaService,
      ProductImageRepository:(await import('../src/Database/repositories/ProductImageRepository')).ProductImageRepository,
      ProductImageService:(await import('../src/Services/ProductImageService')).ProductImageService,
      EmailOutboxRepository:(await import('../src/Database/repositories/EmailOutboxRepository')).EmailOutboxRepository,
      FiscalService:(await import('../src/Services/FiscalService')).FiscalService};
}
function deferred(){let resolve!:()=>void;const promise=new Promise<void>(r=>{resolve=r});return {promise,resolve};}
function override<T extends object>(target:T,key:string,method:any):T {return new Proxy(target,{get(obj,prop){if(prop===key)return method;const value=(obj as any)[prop];return typeof value==='function'?value.bind(obj):value;}});}
function totp(secret:string) {
 const bits=secret.split('').map(x=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(x).toString(2).padStart(5,'0')).join('');
 const key=Buffer.from(bits.match(/.{8}/g)!.map(b=>parseInt(b,2)));
 const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
 const digest=createHmac('sha1',key).update(counter).digest(),offset=digest[digest.length-1]&15;
 return String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
securityTest('in-flight old-password login cannot create a session after password change',async()=>{
 const m=await modules();let resume=deferred();
 try {
  const identity=await createIdentity(), users=new m.UserRepository(m.pool), sessions=new m.AuthSessionRepository(m.pool);
  const user=await users.findById(identity.userId);assert.ok(user);
  const reached=deferred();
  const gated=override(users,'findByEmail',async(email:string)=>{const old=await users.findByEmail(email);reached.resolve();await resume.promise;return old;});
  const service=new m.UserService(gated,sessions,new m.MfaService(users,{} as any,{} as any),{} as any);
  const login=service.login({email:user.email,password:TEST_PASSWORD});
  const blocked=assert.rejects(login,(e:any)=>e.statusCode===401 || e.status===401 || /security settings changed/.test(e.message));
  await reached.promise;
  const changed=await request('/api/account/password/change',{method:'POST',token:identity.accessToken,body:{currentPassword:TEST_PASSWORD,newPassword:'Updated-Password-Audit-123!'}});
  assert.equal(changed.response.status,204,JSON.stringify(changed.json));resume.resolve();await blocked;
  assert.equal((await request('/api/auth/me',{token:identity.accessToken})).response.status,401);
  // Even if session revocation failed, a mismatched credential version cannot authenticate or refresh.
  await db.query('UPDATE user_sessions SET revoked_at=NULL,revoked_reason=NULL WHERE session_id=?',[identity.sessionId]);
  assert.equal((await request('/api/auth/me',{token:identity.accessToken})).response.status,401);
  assert.equal((await request('/api/auth/refresh',{method:'POST',cookie:`refresh_token=${identity.refreshToken}`})).response.status,401);
  const fresh=await service.login({email:user.email,password:'Updated-Password-Audit-123!'});
  assert.equal((await request('/api/auth/me',{token:fresh.accessToken})).response.status,200);
 } finally {resume.resolve();await m.pool.end();}
});
securityTest('stale MFA begin cannot disable confirmed MFA; concurrent confirm has one winner',async()=>{
 const m=await modules();
 try {
  const identity=await createIdentity(),users=new m.UserRepository(m.pool),service=new m.MfaService(users,{} as any,{} as any);
  const initial=await users.findById(identity.userId);assert.ok(initial);
  const setup=await service.begin(initial);
  const stale=await users.findById(identity.userId);assert.ok(stale);
  const code=totp(setup.secret);
  const results=await Promise.allSettled([service.confirm(identity.userId,code),service.confirm(identity.userId,code)]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  await assert.rejects(()=>service.begin(stale));
  const current=await users.findById(identity.userId);assert.equal(current?.mfaEnabled,true);assert.equal(current?.mfaPendingSecretEncrypted,null);
  const winner=results.find(x=>x.status==='fulfilled') as PromiseFulfilledResult<string[]>;
  const [rows]=await db.query<RowDataPacket[]>('SELECT code_hash FROM mfa_recovery_codes WHERE user_id=?',[identity.userId]);
  assert.deepEqual(rows.map(r=>r.code_hash).sort(),winner.value.map(sha256).sort());
  assert.equal((await request('/api/auth/me',{token:identity.accessToken})).response.status,401);
 } finally {await m.pool.end();}
});
securityTest('public batch images omit inactive products',async()=>{
 const productId=await createProduct(1);
 await db.query('UPDATE product SET is_active=FALSE WHERE product_id=?',[productId]);
 await db.query("INSERT INTO product_images(product_id,storage_key,image_url,alt_text,sort_order,content_type,size_bytes) VALUES(?,'draft-test',?,'Draft',0,'image/webp',20)",[productId,'https://example.invalid/draft.webp']);
 assert.equal((await request(`/api/products/${productId}/images`)).response.status,404);
 const batch=await request(`/api/products/images/batch?ids=${productId}`);
 assert.equal(batch.response.status,200);assert.deepEqual(batch.json.imagesByProduct[String(productId)],[]);
});
securityTest('concurrent image finalization enforces the cap and repeated tokens promote once',async()=>{
 const m=await modules();
 try {
  const productId=await createProduct(1),repo=new m.ProductImageRepository(m.pool);
  for(let i=0;i<9;i++)await repo.add({productId,storageKey:'seed-'+i,imageUrl:'https://example.invalid/'+i,contentType:'image/webp',sizeBytes:20,altText:'test',sortOrder:i,displayTheme:'shared'});
  let promotions=0;const objects=new Set<string>();
  const storage={name:'local',promoteProductImage:async({finalKey}:any)=>{promotions++;objects.add(finalKey);return {storageKey:finalKey,publicUrl:'https://example.invalid/'+finalKey,contentType:'image/webp',contentLength:20}},deleteObject:async(key:string)=>{objects.delete(key)}};
  const service=new m.ProductImageService({findById:async()=>({id:productId})} as any,repo,storage as any);
  const token=()=>jwt.sign({purpose:'product-image-upload',productId,tempKey:'temporary/'+randomUUID(),contentType:'image/png',contentLength:20},JWT_SECRET,{issuer:'anglingmaster-api',audience:'product-image-upload',expiresIn:60});
  const first=token(),second=token();
  const results=await Promise.allSettled([service.finalizeUpload(productId,{uploadToken:first}),service.finalizeUpload(productId,{uploadToken:second})]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(await repo.count(productId),10);assert.equal(promotions,1);
  const winner=results[0].status==='fulfilled'?first:second;
  const retry=await service.finalizeUpload(productId,{uploadToken:winner});assert.ok(objects.has(retry.storageKey!));assert.equal(promotions,1);
 } finally {await m.pool.end();}
});
securityTest('cover replacement keeps the old image until the new image commits and works at the image cap',async()=>{
 const m=await modules();
 try {
  const productId=await createProduct(1),repo=new m.ProductImageRepository(m.pool);
  const oldCover=await repo.add({productId,storageKey:'replace-old-cover',imageUrl:'https://example.invalid/replace-old.webp',contentType:'image/webp',sizeBytes:20,altText:'Old cover',sortOrder:0,displayTheme:'light'});
  for(let i=1;i<10;i++)await repo.add({productId,storageKey:'replace-seed-'+i,imageUrl:'https://example.invalid/replace-'+i+'.webp',contentType:'image/webp',sizeBytes:20,altText:'seed',sortOrder:i,displayTheme:'shared'});
  const objects=new Set<string>(['replace-old-cover']);
  let rejectPromotion=true;let tempIndex=0;
  const storage={
   name:'local',
   createProductImageUpload:async()=>({uploadUrl:'https://upload.invalid',fields:{},tempKey:'tmp/replace-'+(++tempIndex),expiresAt:new Date(Date.now()+60_000)}),
   promoteProductImage:async({finalKey}:any)=>{if(rejectPromotion)throw new Error('Injected upload failure');objects.add(finalKey);return {storageKey:finalKey,publicUrl:'https://example.invalid/'+finalKey,contentType:'image/webp',contentLength:20}},
   deleteObject:async(key:string)=>{objects.delete(key)}
  };
  const service=new m.ProductImageService({findById:async()=>({id:productId})} as any,repo,storage as any);

  await assert.rejects(()=>service.createUploadIntent(productId,{contentType:'image/png',contentLength:20}),/at most/);

  const failedIntent=await service.createUploadIntent(productId,{contentType:'image/png',contentLength:20,replaceImageId:oldCover.id});
  await assert.rejects(()=>service.finalizeUpload(productId,{uploadToken:failedIntent.uploadToken,sortOrder:0,theme:'light'}),/Injected upload failure/);
  assert.equal(await repo.count(productId),10);
  assert.ok(await repo.findById(oldCover.id));
  assert.ok(objects.has('replace-old-cover'));

  rejectPromotion=false;
  const successfulIntent=await service.createUploadIntent(productId,{contentType:'image/png',contentLength:20,replaceImageId:oldCover.id});
  const replacement=await service.finalizeUpload(productId,{uploadToken:successfulIntent.uploadToken,sortOrder:0,theme:'light'});
  assert.equal(await repo.count(productId),10);
  assert.equal(await repo.findById(oldCover.id),null);
  assert.equal(replacement.sortOrder,0);
  assert.equal(replacement.displayTheme,'light');
  assert.ok(replacement.storageKey && objects.has(replacement.storageKey));
  assert.equal(objects.has('replace-old-cover'),false);
 } finally {await m.pool.end();}
});
securityTest('cover failure rolls back the image row; uncertain commit never deletes a referenced image',async()=>{
 const m=await modules();
 try {
  const productId=await createProduct(1);const objects=new Set<string>();
  const repo=new m.ProductImageRepository(m.pool);
  const faultPool=override(m.pool,'getConnection',async()=>{
   const connection=await m.pool.getConnection();
   return override(connection,'query',async(sql:any,args:any)=>{
    if(typeof sql==='string' && sql.includes('UPDATE product') && sql.includes('product_image ='))throw new Error('Injected cover failure');
    return connection.query(sql,args);
   });
  });
  const faultRepo=new m.ProductImageRepository(faultPool);
  const storage={name:'local',promoteProductImage:async({finalKey}:any)=>{objects.add(finalKey);return {storageKey:finalKey,publicUrl:'https://example.invalid/'+finalKey,contentType:'image/webp',contentLength:20}},deleteObject:async(key:string)=>{objects.delete(key)}};
  const token=()=>jwt.sign({purpose:'product-image-upload',productId,tempKey:'temporary/'+randomUUID(),contentType:'image/png',contentLength:20},JWT_SECRET,{issuer:'anglingmaster-api',audience:'product-image-upload',expiresIn:60});
  const products={findById:async()=>({id:productId})};
  await assert.rejects(()=>new m.ProductImageService(products as any,faultRepo,storage as any).finalizeUpload(productId,{uploadToken:token()}));
  assert.equal(await repo.count(productId),0);assert.equal(objects.size,0);
  const uncertain=override(repo,'finalizeAtomic',async(...args:any[])=>{await (repo.finalizeAtomic as any)(...args);throw new Error('Commit acknowledgement lost');});
  const stableToken=token();
  await assert.rejects(()=>new m.ProductImageService(products as any,uncertain,storage as any).finalizeUpload(productId,{uploadToken:stableToken}));
  const rows=await repo.list(productId);assert.equal(rows.length,1);assert.ok(objects.has(rows[0].storageKey!));
  const recovered=await new m.ProductImageService(products as any,repo,storage as any).finalizeUpload(productId,{uploadToken:stableToken});assert.equal(recovered.id,rows[0].id);assert.equal(objects.size,1);
 } finally {await m.pool.end();}
});
securityTest('email exhausted lease is failed and a stale worker cannot overwrite the new lease',async()=>{
 const m=await modules();
 try {
  await db.query('DELETE FROM email_outbox');
  const [insert]=await db.query<ResultSetHeader>(`INSERT INTO email_outbox(recipient,template,encrypted_payload,dedupe_key,status,attempts,max_attempts,next_attempt_at,locked_at,locked_by) VALUES('test@example.invalid','contact_message','test','stuck','processing',8,8,DATE_SUB(NOW(),INTERVAL 10 MINUTE),DATE_SUB(NOW(),INTERVAL 10 MINUTE),'dead-worker')`);
  const repo=new m.EmailOutboxRepository(m.pool);assert.equal(await repo.claimNext('replacement'),null);
  const [rows]=await db.query<RowDataPacket[]>('SELECT status FROM email_outbox WHERE email_outbox_id=?',[insert.insertId]);assert.equal(rows[0].status,'failed');
  await db.query("UPDATE email_outbox SET status='pending',attempts=0 WHERE email_outbox_id=?",[insert.insertId]);
  const first=await repo.claimNext('worker');assert.ok(first?.lockedBy);
  await db.query('UPDATE email_outbox SET locked_at=DATE_SUB(NOW(),INTERVAL 10 MINUTE) WHERE email_outbox_id=?',[insert.insertId]);
  const second=await repo.claimNext('worker');assert.ok(second?.lockedBy);assert.notEqual(first.lockedBy,second.lockedBy);
  await repo.markSent(first.id,'stale-provider-id',first.lockedBy);
  const [pending]=await db.query<RowDataPacket[]>('SELECT status,locked_by FROM email_outbox WHERE email_outbox_id=?',[insert.insertId]);assert.equal(pending[0].status,'processing');assert.equal(pending[0].locked_by,second.lockedBy);
  await repo.markSent(second.id,'correct-provider-id',second.lockedBy);
  await repo.markForRetry(first.id,'old failure',new Date(),first.lockedBy);
  const [sent]=await db.query<RowDataPacket[]>('SELECT status,provider_message_id FROM email_outbox WHERE email_outbox_id=?',[insert.insertId]);assert.equal(sent[0].status,'sent');assert.equal(sent[0].provider_message_id,'correct-provider-id');
 } finally {await m.pool.end();}
});
securityTest('stale fiscal workers cannot finish or reschedule jobs owned by a newer lease',async()=>{
 const m=await modules();
 try {
  const identity=await createIdentity(),productId=await createProduct(5);
  const created=await createOrder(identity,productId,'cash');
  assert.equal(created.status,201,JSON.stringify(created.json));
  const orderId=Number(created.json.order.id);assert.ok(orderId>0);
  const service=new m.FiscalService(m.pool,{} as any,{} as any,{} as any,{} as any,{} as any) as any;

  const saleOld=randomUUID(),saleNew=randomUUID(),saleKey='lease-sale-'+randomUUID();
  const [saleInsert]=await db.query<ResultSetHeader>(`INSERT INTO fiscal_jobs(order_id,job_type,idempotency_key,status,attempts,max_attempts,next_attempt_at,locked_at,locked_by) VALUES(?,'sale',?,'processing',0,8,DATE_ADD(NOW(),INTERVAL 1 HOUR),NOW(),?)`,[orderId,saleKey,saleOld]);
  await db.query('UPDATE fiscal_jobs SET locked_by=?,locked_at=NOW() WHERE fiscal_job_id=?',[saleNew,saleInsert.insertId]);
  assert.equal(await service.markSaleJobDone(saleInsert.insertId,saleOld),false);
  assert.equal(await service.rescheduleFailedSaleJob({fiscal_job_id:saleInsert.insertId,order_id:orderId,job_type:'sale',idempotency_key:saleKey,attempts:0,max_attempts:8,leaseToken:saleOld},new Error('stale sale worker')),false);
  let [rows]=await db.query<RowDataPacket[]>('SELECT status,attempts,locked_by,last_error FROM fiscal_jobs WHERE fiscal_job_id=?',[saleInsert.insertId]);
  assert.equal(rows[0].status,'processing');assert.equal(rows[0].attempts,0);assert.equal(rows[0].locked_by,saleNew);assert.equal(rows[0].last_error,null);
  assert.equal(await service.markSaleJobDone(saleInsert.insertId,saleNew),true);
  [rows]=await db.query<RowDataPacket[]>('SELECT status,locked_by,completed_at FROM fiscal_jobs WHERE fiscal_job_id=?',[saleInsert.insertId]);
  assert.equal(rows[0].status,'done');assert.equal(rows[0].locked_by,null);assert.ok(rows[0].completed_at);

  const paymentKey='lease-payment-'+randomUUID();
  const [payment]=await db.query<ResultSetHeader>(`INSERT INTO payments(order_id,provider,idempotency_key,amount,currency,status) VALUES(?,'mock',?,100.00,'RSD','paid')`,[orderId,paymentKey]);
  const refundKey='lease-refund-'+randomUUID(),requestId=randomUUID();
  const [refund]=await db.query<ResultSetHeader>(`INSERT INTO refunds(payment_id,idempotency_key,provider_request_id,operation,execution_mode,fiscalization_required,items_amount,shipping_amount,amount,currency,status) VALUES(?, ?, ?, 'return','automatic',TRUE,100.00,0,100.00,'RSD','succeeded')`,[payment.insertId,refundKey,requestId]);
  const refundOld=randomUUID(),refundNew=randomUUID(),refundJobKey='lease-refund-job-'+randomUUID();
  const [refundJob]=await db.query<ResultSetHeader>(`INSERT INTO fiscal_refund_jobs(order_id,refund_id,idempotency_key,status,attempts,max_attempts,next_attempt_at,locked_at,locked_by) VALUES(?,?,?,'processing',0,8,DATE_ADD(NOW(),INTERVAL 1 HOUR),NOW(),?)`,[orderId,refund.insertId,refundJobKey,refundOld]);
  await db.query('UPDATE fiscal_refund_jobs SET locked_by=?,locked_at=NOW() WHERE fiscal_refund_job_id=?',[refundNew,refundJob.insertId]);
  assert.equal(await service.markRefundJobDone(refundJob.insertId,refundOld),false);
  assert.equal(await service.rescheduleFailedRefundJob({fiscal_refund_job_id:refundJob.insertId,order_id:orderId,refund_id:refund.insertId,idempotency_key:refundJobKey,attempts:0,max_attempts:8,leaseToken:refundOld},new Error('stale refund worker')),false);
  [rows]=await db.query<RowDataPacket[]>('SELECT status,attempts,locked_by,last_error FROM fiscal_refund_jobs WHERE fiscal_refund_job_id=?',[refundJob.insertId]);
  assert.equal(rows[0].status,'processing');assert.equal(rows[0].attempts,0);assert.equal(rows[0].locked_by,refundNew);assert.equal(rows[0].last_error,null);
  assert.equal(await service.rescheduleFailedRefundJob({fiscal_refund_job_id:refundJob.insertId,order_id:orderId,refund_id:refund.insertId,idempotency_key:refundJobKey,attempts:0,max_attempts:8,leaseToken:refundNew},new Error('current refund worker')),true);
  [rows]=await db.query<RowDataPacket[]>('SELECT status,attempts,locked_by,last_error FROM fiscal_refund_jobs WHERE fiscal_refund_job_id=?',[refundJob.insertId]);
  assert.equal(rows[0].status,'pending');assert.equal(rows[0].attempts,1);assert.equal(rows[0].locked_by,null);assert.match(String(rows[0].last_error),/current refund worker/);
 } finally {await m.pool.end();}
});
securityTest('free shipping starts at exactly 5,000 RSD without bypassing carrier limits',async()=>{
 const { calculatePostaCcCodShippingMinor }=await import('../src/Services/PostaCcShipping');
 assert.equal(calculatePostaCcCodShippingMinor(499_999n,2_000),57_273n);
 assert.equal(calculatePostaCcCodShippingMinor(500_000n,2_000),0n);
 assert.equal(calculatePostaCcCodShippingMinor(500_001n,2_000),0n);
 assert.throws(()=>calculatePostaCcCodShippingMinor(500_000n,31_501),/31\.5 kg/);
 assert.throws(()=>calculatePostaCcCodShippingMinor(5_000_001n,2_000),/50,000 RSD/);
});

securityTest('cash delivery order persists zero shipping at the 5,000 RSD threshold',async()=>{
 const identity=await createIdentity(),freeProductId=await createProduct(10),paidProductId=await createProduct(10);
 const delivery=(productId:number,quantity:number)=>({
  ...checkoutBody(productId,'cash',quantity),
  shippingMethod:'delivery',
  addressLine:'Test 12',
  city:'Novi Sad',
  postalCode:'21000'
 });
 const free=await createOrder(identity,freeProductId,'cash',delivery(freeProductId,5));
 assert.equal(free.status,201,JSON.stringify(free.json));
 assert.equal(free.json.order.subtotal,'5000.00');
 assert.equal(free.json.order.shippingCost,'0.00');
 assert.equal(free.json.order.totalAmount,'5000.00');
 const paid=await createOrder(identity,paidProductId,'cash',delivery(paidProductId,4));
 assert.equal(paid.status,201,JSON.stringify(paid.json));
 assert.equal(paid.json.order.subtotal,'4000.00');
 assert.ok(Number(paid.json.order.shippingCost)>0);
 assert.ok(Number(paid.json.order.totalAmount)>4000);
});

securityTest('two requests sharing a checkout intent create one order and consume stock once',async()=>{
 const identity=await createIdentity(),productId=await createProduct(10),key='checkout-'+randomUUID();
 const results=await Promise.all([1,2].map(()=>request('/api/orders',{method:'POST',token:identity.accessToken,headers:{'idempotency-key':key},body:checkoutBody(productId,'cash')})));
 assert.ok(results.every(r=>r.response.status===201));assert.equal(results[0].json.order.id,results[1].json.order.id);
 const [stock]=await db.query<RowDataPacket[]>('SELECT stock FROM product WHERE product_id=?',[productId]);assert.equal(stock[0].stock,9);
});
securityTest('migration can run twice over old schema and preserves unfinished MFA setup',async()=>{
 const migrationDb=`Am_migration_${Date.now()}_security_test`;
 const raw=await readFile(resolve(process.cwd(),'../db/schema.sql'),'utf8');
 const legacy=raw.replaceAll('AnglingMaster',migrationDb).replace(/^    (auth_version|mfa_setup_version|mfa_pending_secret_encrypted|upload_token_hash) .*\n/gm,'');
 try {
  await adminConnection.query(legacy);
  await adminConnection.query(`INSERT INTO ${migrationDb}.users(name,lastname,username,email,password_hash,mfa_enabled,mfa_secret_encrypted) VALUES('Test','Test','mig-user','migration@example.invalid','hash',FALSE,'encrypted-pending')`);
  const script=await readFile(resolve(process.cwd(),'../db/migrations/2026-09-24-security-concurrency.sql'),'utf8');
  await adminConnection.query(`USE ${migrationDb}`);await adminConnection.query(script);await adminConnection.query(script);
  const [rows]=await adminConnection.query<RowDataPacket[]>(`SELECT mfa_enabled,mfa_secret_encrypted,mfa_pending_secret_encrypted,auth_version FROM ${migrationDb}.users`);
  assert.equal(rows.length,1);assert.equal(rows[0].mfa_enabled,0);assert.equal(rows[0].mfa_secret_encrypted,null);assert.equal(rows[0].mfa_pending_secret_encrypted,'encrypted-pending');assert.equal(rows[0].auth_version,0);
 } finally {await adminConnection.query(`DROP DATABASE IF EXISTS ${migrationDb}`);await adminConnection.query(`USE ${DB_NAME}`);}
});

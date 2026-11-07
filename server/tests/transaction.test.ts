import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import type { Pool } from "mysql2/promise";

Object.assign(process.env, {
    NODE_ENV: "test", CLIENT_ORIGIN: "http://localhost:5173", API_PUBLIC_URL: "http://localhost:5000",
    DB_HOST: "127.0.0.1", DB_USER: "test", DB_NAME: "transaction_unit_test",
    JWT_SECRET: randomBytes(64).toString("hex"), DATA_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
    TERMS_VERSION: "qa-test", EMAIL_PROVIDER: "console", FISCAL_PROVIDER: "mock", STORAGE_PROVIDER: "disabled"
});
const deadlock = () => Object.assign(new Error("deadlock"), { code: "ER_LOCK_DEADLOCK" });

function pool(failCommit = false) {
    const events: string[] = [];
    let sequence = 0;
    const db = { async getConnection() {
        const id = ++sequence;
        events.push(`acquire:${id}`);
        return {
            async beginTransaction() { events.push(`begin:${id}`); },
            async commit() { events.push(`commit:${id}`); if (failCommit) throw deadlock(); },
            async rollback() { events.push(`rollback:${id}`); },
            release() { events.push(`release:${id}`); },
            destroy() { events.push(`destroy:${id}`); }
        };
    } } as unknown as Pool;
    return { db, events };
}

test("a rolled-back deadlock retries on a fresh connection after releasing the old one", async () => {
    const { runTransaction } = await import("../src/Database/transaction");
    const { db, events } = pool();
    let attempts = 0;
    const result = await runTransaction(db, async () => {
        if (++attempts === 1) throw deadlock();
        assert.ok(events.indexOf("release:1") < events.indexOf("acquire:2"));
        return "accepted";
    });
    assert.equal(result, "accepted");
    assert.equal(attempts, 2);
    assert.deepEqual(events.filter(e => e.startsWith("commit:")), ["commit:2"]);
});

test("an uncertain COMMIT never replays work and its connection cannot return to the pool", async () => {
    const { runTransaction } = await import("../src/Database/transaction");
    const { db, events } = pool(true);
    let effects = 0;
    await assert.rejects(runTransaction(db, async () => { effects++; }), /deadlock/);
    assert.equal(effects, 1);
    assert.ok(events.includes("destroy:1"));
    assert.ok(!events.some(e => e.startsWith("release:") || e.startsWith("rollback:")));
});

test("exhausted deadlock retries release every connection and return a controlled temporary failure", async () => {
    const { runTransaction } = await import("../src/Database/transaction");
    const { db, events } = pool();
    await assert.rejects(runTransaction(db, async () => { throw deadlock(); }, 3),
        (error: unknown) => (error as { statusCode: number }).statusCode === 503);
    assert.equal(events.filter(e => e.startsWith("release:")).length, 3);
    assert.equal(events.filter(e => e.startsWith("rollback:")).length, 3);
});

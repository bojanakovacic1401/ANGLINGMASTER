import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
const result = spawnSync(process.execPath, ["--import", "tsx", "--test", "tests/wholesale.test.ts", "tests/wholesale-checkout.test.ts", "tests/wholesale-accounts.test.ts"], {
  stdio: "inherit", env: { ...process.env, NODE_ENV: "test", CLIENT_ORIGIN: "http://localhost:5173", API_PUBLIC_URL: "http://localhost:5000",
    DB_HOST: "127.0.0.1", DB_USER: "test", DB_PASSWORD: "", DB_NAME: "b2b_unit_test", DB_SSL_MODE: "disabled",
    JWT_SECRET: randomBytes(64).toString("hex"), DATA_ENCRYPTION_KEY: randomBytes(32).toString("hex"), TERMS_VERSION: "b2b-test",
    EMAIL_PROVIDER: "console", FISCAL_PROVIDER: "mock", PAYMENT_PROVIDER: "mock", STORAGE_PROVIDER: "disabled" }
});
process.exit(result.status ?? 1);

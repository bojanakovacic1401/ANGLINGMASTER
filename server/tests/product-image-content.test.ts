import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import sharp from "sharp";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";

Object.assign(process.env, {
    NODE_ENV: "test", CLIENT_ORIGIN: "http://localhost:5173", API_PUBLIC_URL: "http://localhost:5000",
    DB_HOST: "127.0.0.1", DB_USER: "test", DB_NAME: "image_unit_test",
    JWT_SECRET: randomBytes(64).toString("hex"), DATA_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
    TERMS_VERSION: "qa-test", EMAIL_PROVIDER: "console", FISCAL_PROVIDER: "mock", STORAGE_PROVIDER: "disabled",
    S3_REGION: "eu-central-1", S3_BUCKET: "qa-unit-test", S3_ACCESS_KEY_ID: "qa-unit-test",
    S3_SECRET_ACCESS_KEY: "qa-unit-test", S3_PUBLIC_BASE_URL: "https://images.example.invalid"
});

const input = { tempKey: "tmp/product-images/test.png", finalKey: "products/1/test.webp", expectedContentType: "image/png", expectedContentLength: 0 };
async function provider(send: (command: unknown) => Promise<unknown>) {
    const { S3StorageProvider } = await import("../src/Integrations/storage/S3StorageProvider");
    const storage = new S3StorageProvider();
    Object.defineProperty(storage, "client", { value: { send } });
    return storage;
}
const missing = () => Object.assign(new Error("private-bucket/key"), { $metadata: { httpStatusCode: 404 } });
const unavailable = () => Object.assign(new Error("provider unavailable"), { $metadata: { httpStatusCode: 503 } });

for (const stage of ["head", "get"] as const) {
    test(`a temporary object missing during ${stage} produces a safe 409`, async () => {
        const storage = await provider(async command => {
            if (command instanceof DeleteObjectCommand) return {};
            if (stage === "get" && command instanceof HeadObjectCommand) return { ContentLength: 8, ContentType: "image/png" };
            throw missing();
        });
        await assert.rejects(storage.promoteProductImage({ ...input, expectedContentLength: 8 }),
            (error: unknown) => (error as { statusCode: number; message: string }).statusCode === 409 && !(error as Error).message.includes("private-bucket"));
    });
}

test("a storage outage retains its infrastructure error instead of becoming a client error", async () => {
    const failure = unavailable();
    const storage = await provider(async command => {
        if (command instanceof DeleteObjectCommand) return {};
        throw failure;
    });
    await assert.rejects(storage.promoteProductImage(input), error => error === failure);
});

test("undecodable content cannot write a public object", async () => {
    const broken = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    let puts = 0;
    const storage = await provider(async command => {
        if (command instanceof HeadObjectCommand) return { ContentLength: broken.length, ContentType: "image/png" };
        if (command instanceof GetObjectCommand) return { Body: { transformToByteArray: async () => broken } };
        if (command instanceof PutObjectCommand) puts++;
        return {};
    });
    await assert.rejects(storage.promoteProductImage({ ...input, expectedContentLength: broken.length }),
        (error: unknown) => (error as { statusCode: number }).statusCode === 400);
    assert.equal(puts, 0);
});

test("valid content is re-encoded as WebP and a write outage stays an infrastructure error", async () => {
    const png = await sharp({ create: { width: 4, height: 3, channels: 3, background: "red" } }).png().toBuffer();
    const failure = unavailable();
    let puts = 0;
    const storage = await provider(async command => {
        if (command instanceof HeadObjectCommand) return { ContentLength: png.length, ContentType: "image/png" };
        if (command instanceof GetObjectCommand) return { Body: { transformToByteArray: async () => png } };
        if (command instanceof PutObjectCommand) {
            puts++;
            assert.equal(command.input.ContentType, "image/webp");
            const metadata = await sharp(command.input.Body as Buffer).metadata();
            assert.equal(metadata.format, "webp");
            assert.equal(metadata.width, 4);
            assert.equal(metadata.height, 3);
            assert.equal(metadata.exif, undefined);
            throw failure;
        }
        return {};
    });
    await assert.rejects(storage.promoteProductImage({ ...input, expectedContentLength: png.length }), error => error === failure);
    assert.equal(puts, 1);
});

import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { encodeProductImage } from "./productImageContent";
import { ImageContentError } from "../../Domain/errors/ImageContentError";
import { env } from "../../config/env";
import {
    FinalizedProductImage,
    IStorageProvider,
    ProductImageUploadIntent
} from "./IStorageProvider";

const CONTENT_TYPE_EXTENSIONS: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
};

function matchesMagicBytes(contentType: string, bytes: Uint8Array): boolean {
    if (contentType === "image/jpeg") {
        return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }

    if (contentType === "image/png") {
        const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        return bytes.length >= signature.length && signature.every((value, index) => bytes[index] === value);
    }

    if (contentType === "image/webp") {
        if (bytes.length < 12) return false;
        const riff = String.fromCharCode(...bytes.slice(0, 4));
        const webp = String.fromCharCode(...bytes.slice(8, 12));
        return riff === "RIFF" && webp === "WEBP";
    }

    return false;
}

function encodePublicKey(key: string): string {
    return key.split("/").map((part) => encodeURIComponent(part)).join("/");
}

export class LocalStorageProvider implements IStorageProvider {
    public readonly name = "local";
    private readonly root = path.resolve(env.LOCAL_STORAGE_DIR);

    public async createProductImageUpload(input: {
        contentType: string;
        contentLength: number;
        expiresInSeconds: number;
    }): Promise<ProductImageUploadIntent> {
        const extension = CONTENT_TYPE_EXTENSIONS[input.contentType];

        if (!extension) {
            throw new ImageContentError("Unsupported product image content type.");
        }

        if (!Number.isInteger(input.contentLength) || input.contentLength < 1 || input.contentLength > env.PRODUCT_IMAGE_MAX_BYTES) {
            throw new Error("Invalid product image size.");
        }

        const uploadId = randomUUID();
        const tempKey = `tmp/product-images/${uploadId}.${extension}`;
        const apiBase = env.API_PUBLIC_URL.replace(/\/+$/, "");

        return {
            uploadUrl: `${apiBase}/api/uploads/product-images/${uploadId}`,
            fields: { __localRawUpload: "true" },
            tempKey,
            expiresAt: new Date(Date.now() + input.expiresInSeconds * 1000)
        };
    }

    /**
     * Called only by the authenticated local-upload route in index.ts.
     * The finalization token still binds the expected MIME type and byte count.
     */
    public async storeTemporaryUpload(input: {
        uploadId: string;
        contentType: string;
        bytes: Buffer;
    }): Promise<void> {
        if (!/^[0-9a-f-]{36}$/i.test(input.uploadId)) {
            throw new ImageContentError("Invalid local upload id.");
        }

        const extension = CONTENT_TYPE_EXTENSIONS[input.contentType];
        if (!extension) {
            throw new ImageContentError("Unsupported product image content type.");
        }

        if (!Buffer.isBuffer(input.bytes) || input.bytes.byteLength < 1 || input.bytes.byteLength > env.PRODUCT_IMAGE_MAX_BYTES) {
            throw new ImageContentError("Invalid product image body.");
        }

        if (!matchesMagicBytes(input.contentType, input.bytes.subarray(0, 32))) {
            throw new ImageContentError("Uploaded file content does not match its image type.");
        }

        const tempKey = `tmp/product-images/${input.uploadId}.${extension}`;
        const filePath = this.resolveKey(tempKey, "tmp/product-images/");
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        await fs.writeFile(filePath, input.bytes, { flag: "wx" });
    }

    public async promoteProductImage(input: {
        tempKey: string; finalKey: string; expectedContentType: string; expectedContentLength: number;
    }): Promise<FinalizedProductImage> {
        const tempPath = this.resolveKey(input.tempKey, "tmp/product-images/");
        const finalPath = this.resolveKey(input.finalKey, "products/");
        try {
            let source: Buffer;
            try { source = await fs.readFile(tempPath); }
            catch (error) {
                if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new ImageContentError("Temporary upload is missing. Request a new upload intent.", 409);
                throw error;
            }
            if (source.length !== input.expectedContentLength) throw new ImageContentError("Uploaded image size does not match the upload intent.");
            const encoded = await encodeProductImage(source, input.expectedContentType);
            await fs.mkdir(path.dirname(finalPath), { recursive: true });
            await fs.writeFile(finalPath, encoded, { flag: "wx" });
            return { storageKey: input.finalKey,
                publicUrl: `${env.API_PUBLIC_URL.replace(/\/+$/, "")}/uploads/${encodePublicKey(input.finalKey)}`,
                contentType: "image/webp", contentLength: encoded.length };
        } finally {
            await fs.rm(tempPath, { force: true }).catch(() => undefined);
        }
    }

    public async deleteObject(storageKey: string): Promise<void> {
        const prefix = storageKey.startsWith("products/") ? "products/" : "tmp/product-images/";
        const filePath = this.resolveKey(storageKey, prefix);
        await fs.rm(filePath, { force: true });
    }

    private resolveKey(key: string, allowedPrefix: string): string {
        const normalized = key.replace(/\\/g, "/");
        if (!normalized.startsWith(allowedPrefix) || normalized.includes("..")) {
            throw new Error("Invalid local storage key.");
        }

        const resolved = path.resolve(this.root, ...normalized.split("/"));
        const rootPrefix = `${this.root}${path.sep}`;
        if (resolved !== this.root && !resolved.startsWith(rootPrefix)) {
            throw new Error("Invalid local storage path.");
        }
        return resolved;
    }
}

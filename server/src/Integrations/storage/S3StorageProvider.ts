import { randomUUID } from "crypto";
import {
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    PutObjectCommand,
    S3Client
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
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

function encodePublicKey(key: string): string {
    return key
        .split("/")
        .map((part) => encodeURIComponent(part))
        .join("/");
}

function isMissingObject(error: unknown): boolean {
    return (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode === 404;
}

export class S3StorageProvider implements IStorageProvider {
    public readonly name = "s3";

    private readonly client: S3Client;

    public constructor() {
        this.client = new S3Client({
            region: env.S3_REGION,
            endpoint: env.S3_ENDPOINT ?? undefined,
            forcePathStyle: env.S3_FORCE_PATH_STYLE,
            credentials: {
                accessKeyId: env.S3_ACCESS_KEY_ID!,
                secretAccessKey: env.S3_SECRET_ACCESS_KEY!
            }
        });
    }

    public async createProductImageUpload(input: {
        contentType: string;
        contentLength: number;
        expiresInSeconds: number;
    }): Promise<ProductImageUploadIntent> {
        const extension = CONTENT_TYPE_EXTENSIONS[input.contentType];

        if (!extension) {
            throw new Error("Unsupported product image content type.");
        }

        // The bucket policy supplied in deploy/s3-product-images-policy.json
        // exposes only products/* publicly. tmp/* therefore remains private.
        const tempKey = `tmp/product-images/${randomUUID()}.${extension}`;

        const presigned = await createPresignedPost(this.client, {
            Bucket: env.S3_BUCKET!,
            Key: tempKey,
            Expires: input.expiresInSeconds,
            Fields: {
                "Content-Type": input.contentType
            },
            Conditions: [
                { "Content-Type": input.contentType },
                [
                    "content-length-range",
                    input.contentLength,
                    input.contentLength
                ]
            ]
        });

        return {
            uploadUrl: presigned.url,
            fields: presigned.fields,
            tempKey,
            expiresAt: new Date(
                Date.now() + input.expiresInSeconds * 1000
            )
        };
    }

    public async promoteProductImage(input: {
        tempKey: string; finalKey: string; expectedContentType: string; expectedContentLength: number;
    }): Promise<FinalizedProductImage> {
        try {
            let head;
            try { head = await this.client.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET!, Key: input.tempKey })); }
            catch (error) {
                if (isMissingObject(error)) {
                    throw new ImageContentError("Temporary upload is missing. Request a new upload intent.", 409);
                }
                throw error;
            }
            const length = Number(head.ContentLength ?? 0);
            const type = String(head.ContentType ?? "").split(";")[0].trim().toLowerCase();
            if (length < 1 || length > env.PRODUCT_IMAGE_MAX_BYTES || length !== input.expectedContentLength || type !== input.expectedContentType) throw new ImageContentError("Uploaded image does not match the upload intent.");
            let object;
            try { object = await this.client.send(new GetObjectCommand({ Bucket: env.S3_BUCKET!, Key: input.tempKey })); }
            catch (error) {
                if (isMissingObject(error)) throw new ImageContentError("Temporary upload is missing. Request a new upload intent.", 409);
                throw error;
            }
            if (!object.Body) throw new ImageContentError("Temporary upload is missing.", 409);
            const source = Buffer.from(await object.Body.transformToByteArray());
            if (source.length !== length) throw new ImageContentError("Uploaded image changed while it was being inspected.");
            const encoded = await encodeProductImage(source, input.expectedContentType);
            await this.client.send(new PutObjectCommand({ Bucket: env.S3_BUCKET!, Key: input.finalKey,
                Body: encoded, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }));
            return { storageKey: input.finalKey, publicUrl: `${env.S3_PUBLIC_BASE_URL!.replace(/\/+$/, "")}/${encodePublicKey(input.finalKey)}`,
                contentType: "image/webp", contentLength: encoded.length };
        } finally {
            try { await this.client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET!, Key: input.tempKey })); }
            catch (error) { console.error("Failed to clean temporary product image", error); }
        }
    }

    public async deleteObject(storageKey: string): Promise<void> {
        await this.client.send(
            new DeleteObjectCommand({
                Bucket: env.S3_BUCKET!,
                Key: storageKey
            })
        );
    }
}

import { randomUUID } from "crypto";
import {
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    PutObjectCommand,
    S3Client
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import sharp from "sharp";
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

function matchesMagicBytes(contentType: string, bytes: Uint8Array): boolean {
    if (contentType === "image/jpeg") {
        return (
            bytes.length >= 3 &&
            bytes[0] === 0xff &&
            bytes[1] === 0xd8 &&
            bytes[2] === 0xff
        );
    }

    if (contentType === "image/png") {
        const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        return (
            bytes.length >= signature.length &&
            signature.every((value, index) => bytes[index] === value)
        );
    }

    if (contentType === "image/webp") {
        if (bytes.length < 12) {
            return false;
        }

        const riff = String.fromCharCode(...bytes.slice(0, 4));
        const webp = String.fromCharCode(...bytes.slice(8, 12));
        return riff === "RIFF" && webp === "WEBP";
    }

    return false;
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
        tempKey: string;
        finalKey: string;
        expectedContentType: string;
        expectedContentLength: number;
    }): Promise<FinalizedProductImage> {
        try {
            const head = await this.client.send(
                new HeadObjectCommand({
                    Bucket: env.S3_BUCKET!,
                    Key: input.tempKey
                })
            );

            const contentLength = Number(head.ContentLength ?? 0);
            const contentType = String(head.ContentType ?? "")
                .split(";")[0]
                .trim()
                .toLowerCase();

            if (contentLength !== input.expectedContentLength) {
                throw new Error("Uploaded image size does not match the upload intent.");
            }

            if (contentLength < 1 || contentLength > env.PRODUCT_IMAGE_MAX_BYTES) {
                throw new Error("Uploaded image exceeds the configured size limit.");
            }

            if (contentType !== input.expectedContentType) {
                throw new Error("Uploaded image content type does not match the upload intent.");
            }

            const object = await this.client.send(
                new GetObjectCommand({
                    Bucket: env.S3_BUCKET!,
                    Key: input.tempKey
                })
            );

            if (!object.Body) {
                throw new Error("Uploaded image could not be inspected.");
            }

            const sourceBytes = await object.Body.transformToByteArray();

            if (sourceBytes.byteLength !== contentLength) {
                throw new Error("Uploaded image changed while it was being inspected.");
            }

            if (!matchesMagicBytes(contentType, sourceBytes.subarray(0, 32))) {
                throw new Error("Uploaded file content does not match its image type.");
            }

            const sourceBuffer = Buffer.from(sourceBytes);
            const decoder = sharp(sourceBuffer, {
                failOn: "error",
                limitInputPixels: env.PRODUCT_IMAGE_MAX_PIXELS,
                animated: false
            });

            const metadata = await decoder.metadata();
            const width = metadata.width ?? 0;
            const height = metadata.height ?? 0;
            const pages = metadata.pages ?? 1;

            if (!width || !height) {
                throw new Error("Uploaded image dimensions could not be determined.");
            }

            if (pages > 1) {
                throw new Error("Animated or multi-page product images are not allowed.");
            }

            if (
                width > env.PRODUCT_IMAGE_MAX_WIDTH ||
                height > env.PRODUCT_IMAGE_MAX_HEIGHT ||
                width * height > env.PRODUCT_IMAGE_MAX_PIXELS
            ) {
                throw new Error(
                    `Image dimensions exceed the allowed ${env.PRODUCT_IMAGE_MAX_WIDTH}x${env.PRODUCT_IMAGE_MAX_HEIGHT} / ${env.PRODUCT_IMAGE_MAX_PIXELS} pixel limit.`
                );
            }

            // Decode -> auto-orient -> re-encode. Sharp does not preserve EXIF,
            // GPS, ICC or other metadata unless withMetadata/keepMetadata is
            // explicitly requested, so the public object is metadata-stripped.
            const encoded = await sharp(sourceBuffer, {
                failOn: "error",
                limitInputPixels: env.PRODUCT_IMAGE_MAX_PIXELS,
                animated: false
            })
                .rotate()
                .webp({
                    quality: env.PRODUCT_IMAGE_WEBP_QUALITY,
                    effort: 4
                })
                .toBuffer({ resolveWithObject: true });

            if (
                !encoded.info.width ||
                !encoded.info.height ||
                encoded.info.width > env.PRODUCT_IMAGE_MAX_WIDTH ||
                encoded.info.height > env.PRODUCT_IMAGE_MAX_HEIGHT
            ) {
                throw new Error("Re-encoded image dimensions are invalid.");
            }

            if (
                encoded.data.byteLength < 1 ||
                encoded.data.byteLength > env.PRODUCT_IMAGE_MAX_BYTES
            ) {
                throw new Error("Re-encoded image exceeds the configured size limit.");
            }

            await this.client.send(
                new PutObjectCommand({
                    Bucket: env.S3_BUCKET!,
                    Key: input.finalKey,
                    Body: encoded.data,
                    ContentType: "image/webp",
                    CacheControl: "public, max-age=31536000, immutable"
                })
            );

            const publicBase = env.S3_PUBLIC_BASE_URL!.replace(/\/+$/, "");

            return {
                storageKey: input.finalKey,
                publicUrl: `${publicBase}/${encodePublicKey(input.finalKey)}`,
                contentType: "image/webp",
                contentLength: encoded.data.byteLength
            };
        } finally {
            // A failed validation/re-encode must not leave attacker-controlled
            // uploads around indefinitely. The bucket lifecycle is a second line
            // of defense for abandoned uploads that were never finalized.
            try {
                await this.client.send(
                    new DeleteObjectCommand({
                        Bucket: env.S3_BUCKET!,
                        Key: input.tempKey
                    })
                );
            } catch (error) {
                console.error("Failed to delete temporary product image", error);
            }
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

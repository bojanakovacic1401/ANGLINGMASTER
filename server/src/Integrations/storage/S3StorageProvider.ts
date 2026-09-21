import { randomUUID } from "crypto";
import {
    CopyObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    S3Client
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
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

function encodeCopySource(bucket: string, key: string): string {
    return `${encodeURIComponent(bucket)}/${encodePublicKey(key)}`;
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

        if (contentType !== input.expectedContentType) {
            throw new Error("Uploaded image content type does not match the upload intent.");
        }

        const sample = await this.client.send(
            new GetObjectCommand({
                Bucket: env.S3_BUCKET!,
                Key: input.tempKey,
                Range: "bytes=0-31"
            })
        );

        if (!sample.Body) {
            throw new Error("Uploaded image could not be inspected.");
        }

        const bytes = await sample.Body.transformToByteArray();

        if (!matchesMagicBytes(contentType, bytes)) {
            throw new Error("Uploaded file content does not match its image type.");
        }

        await this.client.send(
            new CopyObjectCommand({
                Bucket: env.S3_BUCKET!,
                Key: input.finalKey,
                CopySource: encodeCopySource(
                    env.S3_BUCKET!,
                    input.tempKey
                ),
                MetadataDirective: "REPLACE",
                ContentType: contentType,
                CacheControl: "public, max-age=31536000, immutable"
            })
        );

        await this.client.send(
            new DeleteObjectCommand({
                Bucket: env.S3_BUCKET!,
                Key: input.tempKey
            })
        );

        const publicBase = env.S3_PUBLIC_BASE_URL!.replace(/\/+$/, "");

        return {
            storageKey: input.finalKey,
            publicUrl: `${publicBase}/${encodePublicKey(input.finalKey)}`,
            contentType,
            contentLength
        };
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

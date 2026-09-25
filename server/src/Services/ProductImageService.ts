import { createHash, randomUUID } from "crypto";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import { HttpError } from "../Middleware/errorMiddleware";
import { IProductRepository } from "../Domain/repositories/IProductRepository";
import {
    IProductImageRepository,
    ProductImageRecord
} from "../Domain/repositories/IProductImageRepository";
import { IStorageProvider } from "../Integrations/storage/IStorageProvider";

const ALLOWED_CONTENT_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp"
]);

const EXTENSIONS: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
};

const TOKEN_ISSUER = "anglingmaster-api";
const TOKEN_AUDIENCE = "product-image-upload";

type ImageUploadClaims = JwtPayload & {
    purpose: "product-image-upload";
    productId: number;
    tempKey: string;
    contentType: string;
    contentLength: number;
    replaceImageId?: number;
};

export type CreateImageUploadInput = {
    contentType: string;
    contentLength: number;
    replaceImageId?: number;
};

export type FinalizeImageUploadInput = {
    uploadToken: string;
    altText?: string;
    sortOrder?: number;
    theme?: "light" | "dark" | "shared" | "featured";
};

export class ProductImageService {
    public constructor(
        private products: IProductRepository,
        private images: IProductImageRepository,
        private storage: IStorageProvider
    ) {}

    public async list(
        productId: number,
        includeInactive = false
    ): Promise<ProductImageRecord[]> {
        this.validateId(productId, "product id");

        const product = await this.products.findById(productId, includeInactive);

        if (!product) {
            throw new HttpError(404, "Product not found.");
        }

        return this.images.list(productId);
    }

    public async listMany(productIds: number[]): Promise<Record<string, ProductImageRecord[]>> {
        const uniqueIds = Array.from(new Set(productIds));

        if (uniqueIds.length === 0 || uniqueIds.length > 100) {
            throw new HttpError(400, "Between 1 and 100 product ids are required.");
        }

        for (const productId of uniqueIds) {
            this.validateId(productId, "product id");
        }

        const rows = await this.images.listMany(uniqueIds);
        const grouped: Record<string, ProductImageRecord[]> = {};

        for (const productId of uniqueIds) {
            grouped[String(productId)] = [];
        }

        for (const image of rows) {
            (grouped[String(image.productId)] ??= []).push(image);
        }

        return grouped;
    }

    public async createUploadIntent(
        productId: number,
        input: CreateImageUploadInput
    ): Promise<{
        uploadUrl: string;
        fields: Record<string, string>;
        uploadToken: string;
        expiresAt: Date;
    }> {
        this.validateId(productId, "product id");
        this.ensureStorageConfigured();

        const product = await this.products.findById(productId, true);

        if (!product) {
            throw new HttpError(404, "Product not found.");
        }

        const contentType = String(input.contentType ?? "")
            .trim()
            .toLowerCase();

        const contentLength = Number(input.contentLength);

        if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
            throw new HttpError(
                400,
                "Product images must be JPEG, PNG or WebP."
            );
        }

        if (
            !Number.isInteger(contentLength) ||
            contentLength < 1 ||
            contentLength > env.PRODUCT_IMAGE_MAX_BYTES
        ) {
            throw new HttpError(
                400,
                `Image size must be between 1 byte and ${env.PRODUCT_IMAGE_MAX_BYTES} bytes.`
            );
        }

        let replaceImageId: number | undefined;
        if (input.replaceImageId !== undefined) {
            replaceImageId = Number(input.replaceImageId);
            this.validateId(replaceImageId, "replacement image id");
            const replacement = await this.images.findById(replaceImageId);
            if (!replacement || replacement.productId !== productId) {
                throw new HttpError(404, "Replacement product image not found.");
            }
        }

        const currentCount = await this.images.count(productId);

        if (currentCount >= env.PRODUCT_IMAGE_MAX_COUNT && replaceImageId === undefined) {
            throw new HttpError(
                409,
                `A product can have at most ${env.PRODUCT_IMAGE_MAX_COUNT} images.`
            );
        }

        const upload = await this.storage.createProductImageUpload({
            contentType,
            contentLength,
            expiresInSeconds: env.PRODUCT_IMAGE_UPLOAD_EXPIRES_SECONDS
        });

        const uploadToken = jwt.sign(
            {
                purpose: "product-image-upload",
                productId,
                tempKey: upload.tempKey,
                contentType,
                contentLength,
                ...(replaceImageId === undefined ? {} : { replaceImageId })
            },
            env.JWT_SECRET,
            {
                algorithm: "HS256",
                issuer: TOKEN_ISSUER,
                audience: TOKEN_AUDIENCE,
                expiresIn: env.PRODUCT_IMAGE_UPLOAD_EXPIRES_SECONDS
            }
        );

        return {
            uploadUrl: upload.uploadUrl,
            fields: upload.fields,
            uploadToken,
            expiresAt: upload.expiresAt
        };
    }

    public async finalizeUpload(
        productId: number,
        input: FinalizeImageUploadInput
    ): Promise<ProductImageRecord> {
        this.validateId(productId, "product id");
        this.ensureStorageConfigured();

        const product = await this.products.findById(productId, true);

        if (!product) {
            throw new HttpError(404, "Product not found.");
        }

        const claims = this.verifyUploadToken(input.uploadToken);

        if (claims.productId !== productId) {
            throw new HttpError(400, "Upload token does not belong to this product.");
        }

        const requestedAltText = input.altText === undefined ? undefined : this.normalizeAltText(input.altText);
        const requestedTheme = input.theme === undefined ? undefined : this.normalizeTheme(input.theme);
        if (input.sortOrder !== undefined) this.normalizeSortOrder(input.sortOrder, 0);
        if (!EXTENSIONS[claims.contentType]) throw new HttpError(400, "Invalid image content type in upload token.");
        const uploadHash = createHash("sha256").update(input.uploadToken).digest("hex");
        let promotedKey: string | null = null;
        try {
            const finalizedResult = await this.images.finalizeAtomic(
                productId,
                uploadHash,
                env.PRODUCT_IMAGE_MAX_COUNT,
                claims.replaceImageId,
                async ({ count, replacing }) => {
                    const finalized = await this.storage.promoteProductImage({
                        tempKey: claims.tempKey,
                        finalKey: `products/${productId}/${randomUUID()}.webp`,
                        expectedContentType: claims.contentType,
                        expectedContentLength: claims.contentLength
                    });
                    promotedKey = finalized.storageKey;
                    return {
                        productId,
                        storageKey: finalized.storageKey,
                        imageUrl: finalized.publicUrl,
                        contentType: finalized.contentType,
                        sizeBytes: finalized.contentLength,
                        altText: requestedAltText ?? replacing?.altText ?? "",
                        sortOrder: this.normalizeSortOrder(input.sortOrder, replacing?.sortOrder ?? count),
                        displayTheme: requestedTheme ?? replacing?.displayTheme ?? "shared"
                    };
                }
            );

            const replacedStorageKey = finalizedResult.replaced?.storageKey;
            if (replacedStorageKey && this.storage.name !== "disabled") {
                try {
                    await this.storage.deleteObject(replacedStorageKey);
                } catch (cleanupError) {
                    // The database already references the new image. An orphaned old
                    // object is safer than rolling the replacement back at this point.
                    console.error("Failed to delete replaced product image from storage", cleanupError);
                }
            }

            return finalizedResult.image;
        } catch (error) {
            if (promotedKey) {
                try {
                    // A failed commit acknowledgement does not prove rollback.
                    if (!await this.images.findByStorageKey(promotedKey)) await this.storage.deleteObject(promotedKey);
                } catch (cleanupError) {
                    console.error("Image cleanup deferred: durable reference could not be checked", cleanupError);
                }
            }
            throw error;
        }
    }

    public async updateMetadata(
        productId: number,
        imageId: number,
        input: {
            altText?: string;
            sortOrder?: number;
        }
    ): Promise<ProductImageRecord> {
        this.validateId(productId, "product id");
        this.validateId(imageId, "image id");

        const existing = await this.images.findById(imageId);

        if (!existing || existing.productId !== productId) {
            throw new HttpError(404, "Product image not found.");
        }

        const altText = input.altText === undefined
            ? existing.altText
            : this.normalizeAltText(input.altText);

        const sortOrder = input.sortOrder === undefined
            ? existing.sortOrder
            : this.normalizeSortOrder(input.sortOrder, existing.sortOrder);

        const updated = await this.images.updateMetadata(
            productId,
            imageId,
            altText,
            sortOrder
        );

        if (!updated) {
            throw new HttpError(404, "Product image not found.");
        }

        await this.images.refreshProductCover(productId);
        return updated;
    }


    public async storageKeysForProduct(productId: number): Promise<string[]> {
        this.validateId(productId, "product id");
        const records = await this.images.list(productId);
        return records
            .map((record) => record.storageKey)
            .filter((key): key is string => Boolean(key));
    }

    public async removeStorageKeys(storageKeys: string[]): Promise<void> {
        if (this.storage.name === "disabled") return;
        for (const storageKey of storageKeys) {
            try {
                await this.storage.deleteObject(storageKey);
            } catch (error) {
                console.error("Failed to delete product image from storage", error);
            }
        }
    }

    public async remove(productId: number, imageId: number): Promise<void> {
        this.validateId(productId, "product id");
        this.validateId(imageId, "image id");

        const removed = await this.images.remove(productId, imageId);

        if (!removed) {
            throw new HttpError(404, "Product image not found.");
        }

        await this.images.refreshProductCover(productId);

        if (removed.storageKey && this.storage.name !== "disabled") {
            try {
                await this.storage.deleteObject(removed.storageKey);
            } catch (error) {
                // The database no longer references the object. Leaving an orphaned
                // object is safer than restoring a broken image record. Storage
                // lifecycle/maintenance can remove such orphans later.
                console.error("Failed to delete product image from storage", error);
            }
        }
    }

    private verifyUploadToken(token: string): ImageUploadClaims {
        if (!token || typeof token !== "string") {
            throw new HttpError(400, "Upload token is required.");
        }

        try {
            const decoded = jwt.verify(token, env.JWT_SECRET, {
                algorithms: ["HS256"],
                issuer: TOKEN_ISSUER,
                audience: TOKEN_AUDIENCE
            });

            if (
                typeof decoded === "string" ||
                decoded.purpose !== "product-image-upload" ||
                !Number.isInteger(decoded.productId) ||
                typeof decoded.tempKey !== "string" ||
                !ALLOWED_CONTENT_TYPES.has(String(decoded.contentType)) ||
                !Number.isInteger(decoded.contentLength) ||
                (decoded.replaceImageId !== undefined &&
                    (!Number.isInteger(decoded.replaceImageId) || Number(decoded.replaceImageId) <= 0))
            ) {
                throw new Error("Invalid upload token claims.");
            }

            return decoded as ImageUploadClaims;
        } catch {
            throw new HttpError(400, "Upload token is invalid or expired.");
        }
    }


    private normalizeTheme(value: FinalizeImageUploadInput["theme"]): "light" | "dark" | "shared" | "featured" {
        if (value === undefined) return "shared";
        if (value === "light" || value === "dark" || value === "shared" || value === "featured") return value;
        throw new HttpError(400, "Image theme must be light, dark, shared or featured.");
    }

    private normalizeAltText(value: string | undefined): string {
        const normalized = String(value ?? "").trim();

        if (normalized.length > 200) {
            throw new HttpError(400, "Image alt text must be at most 200 characters.");
        }

        return normalized;
    }

    private normalizeSortOrder(value: number | undefined, fallback: number): number {
        if (value === undefined) {
            return fallback;
        }

        const normalized = Number(value);

        if (!Number.isInteger(normalized) || normalized < 0 || normalized > 10000) {
            throw new HttpError(400, "Image sort order must be an integer from 0 to 10000.");
        }

        return normalized;
    }

    private validateId(value: number, label: string): void {
        if (!Number.isInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${label}.`);
        }
    }

    private ensureStorageConfigured(): void {
        if (this.storage.name === "disabled") {
            throw new HttpError(
                503,
                "Product image storage is not configured."
            );
        }
    }
}

import { HttpError } from "../../Middleware/errorMiddleware";
import {
    Pool,
    PoolConnection,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    CreateProductImageRecord,
    FinalizeProductImageContext,
    FinalizeProductImageResult,
    IProductImageRepository,
    ProductImageRecord
} from "../../Domain/repositories/IProductImageRepository";

type ImageRow = RowDataPacket & {
    product_image_id: number;
    product_id: number;
    storage_key: string | null;
    image_url: string;
    content_type: string | null;
    size_bytes: number | string | null;
    alt_text: string;
    sort_order: number;
    display_theme: "light" | "dark" | "shared" | "featured";
    created_at: Date;
    updated_at: Date;
};

type CountRow = RowDataPacket & {
    total: number;
};

export class ProductImageRepository implements IProductImageRepository {
    public constructor(private db: Pool) {}

    public async add(
        input: CreateProductImageRecord
    ): Promise<ProductImageRecord> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            INSERT INTO product_images
            (
                product_id,
                storage_key,
                image_url,
                content_type,
                size_bytes,
                alt_text,
                sort_order,
                display_theme
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                input.productId,
                input.storageKey,
                input.imageUrl,
                input.contentType,
                input.sizeBytes,
                input.altText,
                input.sortOrder,
                input.displayTheme
            ]
        );

        const created = await this.findById(result.insertId);

        if (!created) {
            throw new Error("Created product image could not be loaded.");
        }

        return created;
    }

    public async findByStorageKey(storageKey: string): Promise<ProductImageRecord | null> {
        const [rows] = await this.db.query<ImageRow[]>('SELECT * FROM product_images WHERE storage_key = ? LIMIT 1', [storageKey]);
        return rows[0] ? this.mapRow(rows[0]) : null;
    }

    /** Serialize upload retries, count validation, optional replacement, insert and cover update. */
    public async finalizeAtomic(
        productId: number,
        uploadHash: string,
        maxCount: number,
        replaceImageId: number | undefined,
        promote: (context: FinalizeProductImageContext) => Promise<CreateProductImageRecord>
    ): Promise<FinalizeProductImageResult> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [products] = await connection.query<RowDataPacket[]>(
                'SELECT product_id FROM product WHERE product_id = ? FOR UPDATE',
                [productId]
            );
            if (!products.length) throw new HttpError(404, 'Product not found.');

            const [existing] = await connection.query<ImageRow[]>(
                'SELECT * FROM product_images WHERE upload_token_hash = ? AND product_id = ?',
                [uploadHash, productId]
            );
            if (existing[0]) {
                await connection.commit();
                return { image: this.mapRow(existing[0]), replaced: null };
            }

            let replacingRow: ImageRow | null = null;
            if (replaceImageId !== undefined) {
                const [replacementRows] = await connection.query<ImageRow[]>(
                    'SELECT * FROM product_images WHERE product_image_id = ? AND product_id = ? FOR UPDATE',
                    [replaceImageId, productId]
                );
                replacingRow = replacementRows[0] ?? null;
                if (!replacingRow) {
                    throw new HttpError(409, 'The image being replaced changed or no longer exists. Reload the product and try again.');
                }
            }

            const [counts] = await connection.query<CountRow[]>(
                'SELECT COUNT(*) AS total FROM product_images WHERE product_id = ?',
                [productId]
            );
            const count = Number(counts[0].total);
            if (count >= maxCount && !replacingRow) {
                throw new HttpError(409, `A product can have at most ${maxCount} images.`);
            }

            const replacing = replacingRow ? this.mapRow(replacingRow) : null;
            const input = await promote({ count, replacing });
            const [insert] = await connection.query<ResultSetHeader>(
                `INSERT INTO product_images(product_id, storage_key, image_url, content_type, size_bytes, alt_text, sort_order, display_theme, upload_token_hash)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [productId, input.storageKey, input.imageUrl, input.contentType, input.sizeBytes, input.altText, input.sortOrder, input.displayTheme, uploadHash]
            );

            if (replacingRow) {
                const [removed] = await connection.query<ResultSetHeader>(
                    'DELETE FROM product_images WHERE product_image_id = ? AND product_id = ?',
                    [replacingRow.product_image_id, productId]
                );
                if (removed.affectedRows !== 1) {
                    throw new HttpError(409, 'The image being replaced changed. Reload the product and try again.');
                }
            }

            await this.refreshCover(connection, productId);
            const [rows] = await connection.query<ImageRow[]>(
                'SELECT * FROM product_images WHERE product_image_id = ?',
                [insert.insertId]
            );
            if (!rows[0]) throw new Error('Finalized image could not be loaded.');
            await connection.commit();
            return { image: this.mapRow(rows[0]), replaced: replacing };
        } catch (error) {
            try { await connection.rollback(); } catch { /* Preserve original error; commit outcome may be unknown. */ }
            throw error;
        } finally {
            connection.release();
        }
    }

    public async list(productId: number): Promise<ProductImageRecord[]> {
        const [rows] = await this.db.query<ImageRow[]>(
            `
            SELECT
                product_image_id,
                product_id,
                storage_key,
                image_url,
                content_type,
                size_bytes,
                alt_text,
                sort_order,
                display_theme,
                created_at,
                updated_at
            FROM product_images
            WHERE product_id = ?
            ORDER BY sort_order ASC, product_image_id ASC
            `,
            [productId]
        );

        return rows.map((row) => this.mapRow(row));
    }

    public async listMany(productIds: number[]): Promise<ProductImageRecord[]> {
        const uniqueIds = Array.from(new Set(productIds));

        if (uniqueIds.length === 0) {
            return [];
        }

        const placeholders = uniqueIds.map(() => "?").join(", ");
        const [rows] = await this.db.query<ImageRow[]>(
            `
            SELECT
                product_image_id,
                product_id,
                storage_key,
                image_url,
                content_type,
                size_bytes,
                alt_text,
                sort_order,
                display_theme,
                created_at,
                updated_at
            FROM product_images
            WHERE product_id IN (${placeholders})
              AND EXISTS (SELECT 1 FROM product p WHERE p.product_id = product_images.product_id AND p.is_active = TRUE)
            ORDER BY product_id ASC, sort_order ASC, product_image_id ASC
            `,
            uniqueIds
        );

        return rows.map((row) => this.mapRow(row));
    }

    public async findById(imageId: number): Promise<ProductImageRecord | null> {
        const [rows] = await this.db.query<ImageRow[]>(
            `
            SELECT
                product_image_id,
                product_id,
                storage_key,
                image_url,
                content_type,
                size_bytes,
                alt_text,
                sort_order,
                display_theme,
                created_at,
                updated_at
            FROM product_images
            WHERE product_image_id = ?
            LIMIT 1
            `,
            [imageId]
        );

        return rows.length === 0 ? null : this.mapRow(rows[0]);
    }

    public async count(productId: number): Promise<number> {
        const [rows] = await this.db.query<CountRow[]>(
            `
            SELECT COUNT(*) AS total
            FROM product_images
            WHERE product_id = ?
            `,
            [productId]
        );

        return Number(rows[0]?.total ?? 0);
    }

    public async updateMetadata(
        productId: number,
        imageId: number,
        altText: string,
        sortOrder: number
    ): Promise<ProductImageRecord | null> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE product_images
            SET alt_text = ?, sort_order = ?
            WHERE product_image_id = ? AND product_id = ?
            `,
            [altText, sortOrder, imageId, productId]
        );

        if (result.affectedRows === 0) {
            return null;
        }

        return this.findById(imageId);
    }

    public async remove(
        productId: number,
        imageId: number
    ): Promise<ProductImageRecord | null> {
        const image = await this.findById(imageId);

        if (!image || image.productId !== productId) {
            return null;
        }

        const [result] = await this.db.query<ResultSetHeader>(
            `
            DELETE FROM product_images
            WHERE product_image_id = ? AND product_id = ?
            `,
            [imageId, productId]
        );

        return result.affectedRows === 1 ? image : null;
    }

    public async refreshProductCover(productId: number): Promise<void> {
        await this.refreshCover(this.db, productId);
    }

    private async refreshCover(connection: Pool | PoolConnection, productId: number): Promise<void> {
        await connection.query(
            `
            UPDATE product
            SET product_image = (
                SELECT pi.image_url
                FROM product_images pi
                WHERE pi.product_id = ?
                  AND pi.display_theme <> 'featured'
                ORDER BY pi.sort_order ASC, pi.product_image_id ASC
                LIMIT 1
            )
            WHERE product_id = ?
            `,
            [productId, productId]
        );
    }

    private mapRow(row: ImageRow): ProductImageRecord {
        return {
            id: row.product_image_id,
            productId: row.product_id,
            storageKey: row.storage_key,
            imageUrl: row.image_url,
            contentType: row.content_type,
            sizeBytes:
                row.size_bytes === null
                    ? null
                    : Number(row.size_bytes),
            altText: row.alt_text,
            sortOrder: row.sort_order,
            displayTheme: row.display_theme,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }
}

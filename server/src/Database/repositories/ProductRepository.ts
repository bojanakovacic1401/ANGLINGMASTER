import { runTransaction } from "../transaction";
import { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
    CreateProductInput,
    CreateProductVariantInput,
    IProductRepository,
    StockAwareUpdateResult,
    UpdateProductDetailsInput,
    UpdateProductVariantInput
} from "../../Domain/repositories/IProductRepository";
import { Product } from "../../Domain/models/Product";
import { ProductVariant } from "../../Domain/models/ProductVariant";
import { searchTerms } from "../../utils/searchTerms";
import { ProductSubcategory } from "../../Domain/productSubcategories";

type ProductRow = RowDataPacket & {
    product_id: number;
    sku: string;
    product_name: string;
    product_price: string;
    discount_percent: number;
    product_description: string | null;
    product_short_description: string | null;
    product_image: string | null;
    stock: number;
    shipping_weight_grams: number;
    product_category: string;
    fiscal_tax_label: string | null;
    is_featured: number | boolean;
    featured_sort_order: number;
    is_active: number | boolean;
    created_at: Date;
    updated_at: Date;
};

type CategoryRow = RowDataPacket & {
    product_id: number;
    name: string;
    is_primary: number | boolean;
};

type VariantRow = RowDataPacket & {
    variant_id: number;
    product_id: number;
    sku: string;
    aroma: string | null;
    size_label: string | null;
    package_label: string | null;
    price: string;
    stock: number;
    is_active: number | boolean;
    sort_order: number;
    created_at: Date;
    updated_at: Date;
};

export class ProductRepository implements IProductRepository {
    public constructor(private db: Pool) {}

    public async create(product: CreateProductInput): Promise<Product> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [result] = await connection.query<ResultSetHeader>(
                `INSERT INTO product
                    (sku, product_name, product_price, discount_percent, product_description, product_short_description, product_image, stock, shipping_weight_grams, product_category, fiscal_tax_label, is_featured, featured_sort_order)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [product.sku, product.name, product.price, product.discountPercent, product.description, product.shortDescription, product.image, product.stock, product.shippingWeightGrams, product.category, product.fiscalTaxLabel, product.isFeatured ?? false, product.featuredSortOrder ?? 0]
            );
            await this.setCategoriesWithConnection(connection, result.insertId, product.categories?.length ? product.categories : [product.category]);
            await this.setSubcategoriesWithConnection(connection, result.insertId, product.subcategories ?? []);
            await connection.commit();
            const created = await this.findById(result.insertId, true);
            if (!created) throw new Error("Created product could not be loaded.");
            return created;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async findById(id: number, includeInactive = false): Promise<Product | null> {
        const [rows] = await this.db.query<ProductRow[]>(
            `SELECT product_id, sku, product_name, product_price, discount_percent, product_description, product_short_description, product_image,
                    stock, shipping_weight_grams, product_category, fiscal_tax_label, is_featured, featured_sort_order, is_active, created_at, updated_at
             FROM product
             WHERE product_id = ? AND (? = TRUE OR is_active = TRUE)
             LIMIT 1`,
            [id, includeInactive]
        );
        if (!rows.length) return null;
        const products = await this.hydrate(rows.map((row) => this.mapRowToProduct(row)), includeInactive);
        return products[0] ?? null;
    }

    public async findByCategory(category: string): Promise<Product[]> {
        const [rows] = await this.db.query<ProductRow[]>(
            `SELECT DISTINCT p.product_id, p.sku, p.product_name, p.product_price, p.discount_percent, p.product_description, p.product_short_description,
                    p.product_image, p.stock, p.shipping_weight_grams, p.product_category, p.fiscal_tax_label, p.is_featured, p.featured_sort_order, p.is_active,
                    p.created_at, p.updated_at
             FROM product p
             LEFT JOIN product_category_map pcm ON pcm.product_id = p.product_id
             LEFT JOIN product_categories pc ON pc.category_id = pcm.category_id
             WHERE p.is_active = TRUE
               AND (pc.name = ? OR p.product_category = ?)
             ORDER BY p.created_at DESC`,
            [category, category]
        );
        return this.hydrate(rows.map((row) => this.mapRowToProduct(row)), false);
    }

    public async findAll(limit = 50, offset = 0): Promise<Product[]> {
        const [rows] = await this.db.query<ProductRow[]>(
            `SELECT product_id, sku, product_name, product_price, discount_percent, product_description, product_short_description, product_image,
                    stock, shipping_weight_grams, product_category, fiscal_tax_label, is_featured, featured_sort_order, is_active, created_at, updated_at
             FROM product
             WHERE is_active = TRUE
             ORDER BY created_at DESC, product_id DESC
             LIMIT ? OFFSET ?`,
            [limit, offset]
        );
        return this.hydrate(rows.map((row) => this.mapRowToProduct(row)), false);
    }

    public async updateDetails(id: number, product: UpdateProductDetailsInput): Promise<StockAwareUpdateResult> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.query<(RowDataPacket & { stock: number })[]>(
                `SELECT stock FROM product WHERE product_id = ? LIMIT 1 FOR UPDATE`,
                [id]
            );
            if (!rows.length) {
                await connection.rollback();
                return "not_found";
            }
            if (product.stock !== undefined && Number(rows[0].stock) !== product.expectedStock) {
                await connection.rollback();
                return "stock_conflict";
            }

            const stockAssignment = product.stock === undefined ? "" : ", stock = ?";
            const values: Array<string | number | boolean | null> = [
                product.sku, product.name, product.price, product.discountPercent, product.description, product.shortDescription,
                product.image, product.shippingWeightGrams, product.category, product.fiscalTaxLabel,
                product.isFeatured, product.featuredSortOrder
            ];
            if (product.stock !== undefined) values.push(product.stock);
            values.push(id);

            await connection.query<ResultSetHeader>(
                `UPDATE product
                 SET sku = ?, product_name = ?, product_price = ?, discount_percent = ?, product_description = ?, product_short_description = ?,
                     product_image = ?, shipping_weight_grams = ?, product_category = ?, fiscal_tax_label = ?,
                     is_featured = ?, featured_sort_order = ?${stockAssignment}
                 WHERE product_id = ?`,
                values
            );
            if (product.categories?.length) {
                await this.setCategoriesWithConnection(connection, id, product.categories);
            }
            if (product.subcategories !== undefined) await this.setSubcategoriesWithConnection(connection, id, product.subcategories);
            await connection.commit();
            return "updated";
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async updateStock(id: number, stock: number, expectedStock: number): Promise<StockAwareUpdateResult> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.query<(RowDataPacket & { stock: number })[]>(
                `SELECT stock
                 FROM product
                 WHERE product_id = ? AND is_active = TRUE
                 LIMIT 1
                 FOR UPDATE`,
                [id]
            );
            if (!rows.length) {
                await connection.rollback();
                return "not_found";
            }
            if (Number(rows[0].stock) !== expectedStock) {
                await connection.rollback();
                return "stock_conflict";
            }

            await connection.query<ResultSetHeader>(
                `UPDATE product SET stock = ? WHERE product_id = ?`,
                [stock, id]
            );
            await connection.commit();
            return "updated";
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async setCategories(id: number, categories: string[]): Promise<void> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            await this.setCategoriesWithConnection(connection, id, categories);
            await connection.query<ResultSetHeader>(
                `UPDATE product SET product_category = ? WHERE product_id = ?`,
                [categories[0], id]
            );
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async createVariant(productId: number, variant: CreateProductVariantInput): Promise<ProductVariant> {
        const [result] = await this.db.query<ResultSetHeader>(
            `INSERT INTO product_variants
                (product_id, sku, aroma, size_label, package_label, price, stock, is_active, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                productId,
                variant.sku,
                variant.aroma,
                variant.size,
                variant.packageLabel,
                variant.price,
                variant.stock,
                variant.isActive ?? true,
                variant.sortOrder ?? 0
            ]
        );
        const [rows] = await this.db.query<VariantRow[]>(
            `SELECT variant_id, product_id, sku, aroma, size_label, package_label, price, stock,
                    is_active, sort_order, created_at, updated_at
             FROM product_variants WHERE variant_id = ? LIMIT 1`,
            [result.insertId]
        );
        return this.mapVariant(rows[0]);
    }

    public async listSubcategories(): Promise<ProductSubcategory[]> {
        const [rows] = await this.db.query<RowDataPacket[]>(`SELECT pc.name AS category, sc.name
            FROM product_subcategories sc JOIN product_categories pc ON pc.category_id = sc.category_id
            ORDER BY pc.name, sc.name`);
        return rows.map(row => ({ category: row.category, name: row.name }));
    }

    public async updateVariant(productId: number, variantId: number, variant: UpdateProductVariantInput): Promise<StockAwareUpdateResult> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.query<(RowDataPacket & { stock: number })[]>(
                `SELECT stock
                 FROM product_variants
                 WHERE variant_id = ? AND product_id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [variantId, productId]
            );
            if (!rows.length) {
                await connection.rollback();
                return "not_found";
            }
            if (variant.stock !== undefined && Number(rows[0].stock) !== variant.expectedStock) {
                await connection.rollback();
                return "stock_conflict";
            }

            const assignments: string[] = [];
            const values: Array<string | number | boolean | null> = [];
            const add = (column: string, value: string | number | boolean | null): void => {
                assignments.push(`${column} = ?`);
                values.push(value);
            };

            if (variant.sku !== undefined) add("sku", variant.sku);
            if (variant.aroma !== undefined) add("aroma", variant.aroma);
            if (variant.size !== undefined) add("size_label", variant.size);
            if (variant.packageLabel !== undefined) add("package_label", variant.packageLabel);
            if (variant.price !== undefined) add("price", variant.price);
            if (variant.stock !== undefined) add("stock", variant.stock);
            if (variant.isActive !== undefined) add("is_active", variant.isActive);
            if (variant.sortOrder !== undefined) add("sort_order", variant.sortOrder);

            if (assignments.length) {
                await connection.query<ResultSetHeader>(
                    `UPDATE product_variants SET ${assignments.join(", ")} WHERE variant_id = ? AND product_id = ?`,
                    [...values, variantId, productId]
                );
            }
            await connection.commit();
            return "updated";
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async deactivateVariant(productId: number, variantId: number): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE product_variants SET is_active = FALSE WHERE variant_id = ? AND product_id = ?`,
            [variantId, productId]
        );
        return result.affectedRows > 0;
    }

    public async search(searchTerm: string, limit = 30): Promise<Product[]> {
        const terms = searchTerms(searchTerm);
        if (!terms.length) return [];

        // Each word must match somewhere on the product, but the words may
        // appear in any order and even in different searchable fields.
        const termCondition = `(
            LOCATE(LOWER(?), LOWER(COALESCE(p.product_name, ''))) > 0 OR
            LOCATE(LOWER(?), LOWER(COALESCE(p.sku, ''))) > 0 OR
            LOCATE(LOWER(?), LOWER(COALESCE(p.product_category, ''))) > 0 OR
            LOCATE(LOWER(?), LOWER(COALESCE(p.product_description, ''))) > 0 OR
            EXISTS (
                SELECT 1
                FROM product_category_map pcm_search
                INNER JOIN product_categories pc_search ON pc_search.category_id = pcm_search.category_id
                WHERE pcm_search.product_id = p.product_id
                  AND LOCATE(LOWER(?), LOWER(COALESCE(pc_search.name, ''))) > 0
            ) OR
            EXISTS (
                SELECT 1
                FROM product_variants pv_search
                WHERE pv_search.product_id = p.product_id
                  AND pv_search.is_active = TRUE
                  AND (
                    LOCATE(LOWER(?), LOWER(COALESCE(pv_search.sku, ''))) > 0 OR
                    LOCATE(LOWER(?), LOWER(COALESCE(pv_search.aroma, ''))) > 0 OR
                    LOCATE(LOWER(?), LOWER(COALESCE(pv_search.size_label, ''))) > 0 OR
                    LOCATE(LOWER(?), LOWER(COALESCE(pv_search.package_label, ''))) > 0
                  )
            ) OR EXISTS (
                SELECT 1 FROM product_subcategory_map psm_search
                JOIN product_subcategories sc_search ON sc_search.subcategory_id = psm_search.subcategory_id
                WHERE psm_search.product_id = p.product_id AND LOCATE(LOWER(?), LOWER(sc_search.name)) > 0
            )
        )`;

        const searchClause = terms.map(() => termCondition).join(" AND ");
        const params = terms.flatMap((term) => Array(10).fill(term));

        const [rows] = await this.db.query<ProductRow[]>(
            `SELECT p.product_id, p.sku, p.product_name, p.product_price, p.discount_percent, p.product_description, p.product_short_description,
                    p.product_image, p.stock, p.shipping_weight_grams, p.product_category, p.fiscal_tax_label, p.is_featured, p.featured_sort_order, p.is_active,
                    p.created_at, p.updated_at
             FROM product p
             WHERE p.is_active = TRUE
               AND ${searchClause}
             ORDER BY p.product_name ASC
             LIMIT ?`,
            [...params, limit]
        );
        return this.hydrate(rows.map((row) => this.mapRowToProduct(row)), false);
    }


    public async hardDelete(id: number): Promise<"deleted" | "referenced" | "not_found"> {
        try {
            return await runTransaction(this.db, async connection => {
                const [products] = await connection.query<RowDataPacket[]>(
                    "SELECT product_id FROM product WHERE product_id = ? FOR UPDATE", [id]);
                if (!products.length) return "not_found" as const;
                const [references] = await connection.query<(RowDataPacket & { in_use: number })[]>(
                    `SELECT (EXISTS(SELECT 1 FROM order_items WHERE product_id = ?)
                        OR EXISTS(SELECT 1 FROM inventory_reservations WHERE product_id = ?)) AS in_use`, [id, id]);
                if (Boolean(references[0]?.in_use)) return "referenced" as const;
                await connection.query("DELETE FROM product WHERE product_id = ?", [id]);
                return "deleted" as const;
            });
        } catch (error) {
            if (["ER_ROW_IS_REFERENCED_2", "ER_ROW_IS_REFERENCED"].includes((error as { code: string }).code)) return "referenced";
            throw error;
        }
    }

    public async deactivate(id: number): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `UPDATE product SET is_active = FALSE WHERE product_id = ?`,
            [id]
        );
        return result.affectedRows > 0;
    }

    private async hydrate(products: Product[], includeInactiveVariants: boolean): Promise<Product[]> {
        if (!products.length) return products;
        const ids = products.map((product) => product.id);
        const placeholders = ids.map(() => "?").join(",");
        const [categoryRows] = await this.db.query<CategoryRow[]>(
            `SELECT pcm.product_id, pc.name, pcm.is_primary
             FROM product_category_map pcm
             INNER JOIN product_categories pc ON pc.category_id = pcm.category_id
             WHERE pcm.product_id IN (${placeholders})
             ORDER BY pcm.product_id, pcm.is_primary DESC, pc.name ASC`,
            ids
        );
        const [variantRows] = await this.db.query<VariantRow[]>(
            `SELECT variant_id, product_id, sku, aroma, size_label, package_label, price, stock,
                    is_active, sort_order, created_at, updated_at
             FROM product_variants
             WHERE product_id IN (${placeholders})
               AND (? = TRUE OR is_active = TRUE)
             ORDER BY product_id, sort_order, variant_id`,
            [...ids, includeInactiveVariants]
        );
        const [subcategoryRows] = await this.db.query<RowDataPacket[]>(`SELECT psm.product_id, pc.name AS category, sc.name
            FROM product_subcategory_map psm JOIN product_subcategories sc ON sc.subcategory_id = psm.subcategory_id
            JOIN product_categories pc ON pc.category_id = sc.category_id
            WHERE psm.product_id IN (${placeholders}) ORDER BY psm.product_id, pc.name, sc.name`, ids);
        const byId = new Map(products.map((product) => [product.id, product]));
        for (const row of subcategoryRows) byId.get(row.product_id)?.subcategories.push({ category: row.category, name: row.name });
        for (const row of categoryRows) {
            const product = byId.get(row.product_id);
            if (product && !product.categories.includes(row.name)) product.categories.push(row.name);
        }
        for (const product of products) {
            if (!product.categories.length && product.category) product.categories = [product.category];
        }
        for (const row of variantRows) {
            const product = byId.get(row.product_id);
            if (product) product.variants.push(this.mapVariant(row));
        }
        return products;
    }

    private async setCategoriesWithConnection(connection: PoolConnection, productId: number, categories: string[]): Promise<void> {
        const normalized = Array.from(new Set(categories.map((item) => item.trim()).filter(Boolean)));
        if (!normalized.length) return;
        await connection.query<ResultSetHeader>(`DELETE FROM product_category_map WHERE product_id = ?`, [productId]);
        for (let index = 0; index < normalized.length; index += 1) {
            const name = normalized[index];
            await connection.query<ResultSetHeader>(
                `INSERT INTO product_categories (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)`,
                [name]
            );
            const [rows] = await connection.query<(RowDataPacket & { category_id: number })[]>(
                `SELECT category_id FROM product_categories WHERE name = ? LIMIT 1`,
                [name]
            );
            await connection.query<ResultSetHeader>(
                `INSERT INTO product_category_map (product_id, category_id, is_primary) VALUES (?, ?, ?)`,
                [productId, rows[0].category_id, index === 0]
            );
        }
        await connection.query(`DELETE psm FROM product_subcategory_map psm
            JOIN product_subcategories sc ON sc.subcategory_id = psm.subcategory_id
            LEFT JOIN product_category_map pcm ON pcm.product_id = psm.product_id AND pcm.category_id = sc.category_id
            WHERE psm.product_id = ? AND pcm.category_id IS NULL`, [productId]);
    }

    private async setSubcategoriesWithConnection(connection: PoolConnection, productId: number, subcategories: ProductSubcategory[]): Promise<void> {
        await connection.query("DELETE FROM product_subcategory_map WHERE product_id = ?", [productId]);
        for (const item of subcategories) {
            const [categories] = await connection.query<RowDataPacket[]>(`SELECT pc.category_id FROM product_categories pc
                JOIN product_category_map pcm ON pcm.category_id = pc.category_id WHERE pcm.product_id = ? AND pc.name = ? LIMIT 1`, [productId, item.category]);
            if (!categories[0]) throw new Error("Podkategorija nema roditeljsku kategoriju proizvoda.");
            const categoryId = categories[0].category_id;
            await connection.query("INSERT INTO product_subcategories (category_id, name) VALUES (?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name)", [categoryId, item.name]);
            const [children] = await connection.query<RowDataPacket[]>("SELECT subcategory_id FROM product_subcategories WHERE category_id = ? AND name = ? LIMIT 1", [categoryId, item.name]);
            await connection.query("INSERT INTO product_subcategory_map (product_id, subcategory_id) VALUES (?, ?)", [productId, children[0].subcategory_id]);
        }
    }

    private mapRowToProduct(row: ProductRow): Product {
        return new Product(
            row.product_id, row.sku, row.product_name, row.product_price, Number(row.discount_percent ?? 0), row.product_description, row.product_short_description,
            row.product_image, row.stock, row.shipping_weight_grams, row.product_category, row.fiscal_tax_label,
            Boolean(row.is_featured), row.featured_sort_order, Boolean(row.is_active), row.created_at, row.updated_at, [], []
        );
    }

    private mapVariant(row: VariantRow): ProductVariant {
        return new ProductVariant(
            row.variant_id, row.product_id, row.sku, row.aroma, row.size_label, row.package_label,
            row.price, row.stock, Boolean(row.is_active), row.sort_order, row.created_at, row.updated_at
        );
    }
}

import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
    CreateProductInput,
    IProductRepository,
    UpdateProductDetailsInput
} from "../../Domain/repositories/IProductRepository";
import { Product } from "../../Domain/models/Product";

type ProductRow = RowDataPacket & {
    product_id: number;
    sku: string;
    product_name: string;
    product_price: string;
    product_description: string | null;
    product_image: string | null;
    stock: number;
    product_category: string;
    fiscal_tax_label: string | null;
    is_active: number | boolean;
    created_at: Date;
    updated_at: Date;
};

export class ProductRepository implements IProductRepository {
    public constructor(private db: Pool) {}

    public async create(product: CreateProductInput): Promise<Product> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            INSERT INTO product
                (
                    sku,
                    product_name,
                    product_price,
                    product_description,
                    product_image,
                    stock,
                    product_category,
                    fiscal_tax_label
                )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                product.sku,
                product.name,
                product.price,
                product.description,
                product.image,
                product.stock,
                product.category,
                product.fiscalTaxLabel
            ]
        );

        return new Product(
            result.insertId,
            product.sku,
            product.name,
            product.price,
            product.description,
            product.image,
            product.stock,
            product.category,
            product.fiscalTaxLabel,
            true,
            new Date(),
            new Date()
        );
    }

    public async findById(
        id: number,
        includeInactive = false
    ): Promise<Product | null> {
        const [rows] = await this.db.query<ProductRow[]>(
            `
            SELECT
                product_id,
                sku,
                product_name,
                product_price,
                product_description,
                product_image,
                stock,
                product_category,
                fiscal_tax_label,
                is_active,
                created_at,
                updated_at
            FROM product
            WHERE product_id = ?
              AND (? = TRUE OR is_active = TRUE)
            LIMIT 1
            `,
            [id, includeInactive]
        );

        return rows.length === 0 ? null : this.mapRowToProduct(rows[0]);
    }

    public async findByCategory(category: string): Promise<Product[]> {
        const [rows] = await this.db.query<ProductRow[]>(
            `
            SELECT
                product_id,
                sku,
                product_name,
                product_price,
                product_description,
                product_image,
                stock,
                product_category,
                fiscal_tax_label,
                is_active,
                created_at,
                updated_at
            FROM product
            WHERE product_category = ?
              AND is_active = TRUE
            ORDER BY created_at DESC
            `,
            [category]
        );

        return rows.map((row) => this.mapRowToProduct(row));
    }

    public async findAll(limit = 50, offset = 0): Promise<Product[]> {
        const [rows] = await this.db.query<ProductRow[]>(
            `
            SELECT
                product_id,
                sku,
                product_name,
                product_price,
                product_description,
                product_image,
                stock,
                product_category,
                fiscal_tax_label,
                is_active,
                created_at,
                updated_at
            FROM product
            WHERE is_active = TRUE
            ORDER BY created_at DESC
            LIMIT ? OFFSET ?
            `,
            [limit, offset]
        );

        return rows.map((row) => this.mapRowToProduct(row));
    }

    public async updateDetails(
        id: number,
        product: UpdateProductDetailsInput
    ): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE product
            SET sku = ?,
                product_name = ?,
                product_price = ?,
                product_description = ?,
                product_image = ?,
                product_category = ?,
                fiscal_tax_label = ?
            WHERE product_id = ?
            `,
            [
                product.sku,
                product.name,
                product.price,
                product.description,
                product.image,
                product.category,
                product.fiscalTaxLabel,
                id
            ]
        );

        return result.affectedRows > 0;
    }

    public async updateStock(id: number, stock: number): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE product
            SET stock = ?
            WHERE product_id = ?
              AND is_active = TRUE
            `,
            [stock, id]
        );

        return result.affectedRows > 0;
    }

    public async search(searchTerm: string, limit = 30): Promise<Product[]> {
        const [rows] = await this.db.query<ProductRow[]>(
            `
            SELECT
                product_id,
                sku,
                product_name,
                product_price,
                product_description,
                product_image,
                stock,
                product_category,
                fiscal_tax_label,
                is_active,
                created_at,
                updated_at
            FROM product
            WHERE is_active = TRUE
              AND (product_name LIKE ? OR sku LIKE ? OR product_category LIKE ?)
            ORDER BY product_name ASC
            LIMIT ?
            `,
            [
                `%${searchTerm}%`,
                `%${searchTerm}%`,
                `%${searchTerm}%`,
                limit
            ]
        );

        return rows.map((row) => this.mapRowToProduct(row));
    }

    public async deactivate(id: number): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(
            `
            UPDATE product
            SET is_active = FALSE
            WHERE product_id = ?
            `,
            [id]
        );

        return result.affectedRows > 0;
    }

    private mapRowToProduct(row: ProductRow): Product {
        return new Product(
            row.product_id,
            row.sku,
            row.product_name,
            row.product_price,
            row.product_description,
            row.product_image,
            row.stock,
            row.product_category,
            row.fiscal_tax_label,
            Boolean(row.is_active),
            row.created_at,
            row.updated_at
        );
    }
}

import {Pool} from "mysql2/promise";
import { CreateProductInput, IProductRepository } from "../../Domain/repositories/IProductRepository";
import { Product } from "../../Domain/models/Product";

export class ProductRepository implements IProductRepository{
    public constructor(private db: Pool) {}

    public async create(product: CreateProductInput): Promise<Product>{
        const [result]: any = await this.db.query(
            `
            INSERT INTO product
            (product_name, product_price, product_description, product_image, stock, product_category)
            VALUES(?,?,?,?,?,?)
            `,
            [
                product.name,
                product.price,
                product.description ?? null,
                product.image ?? null,
                product.stock,
                product.category
            ]
        );

        return new Product(
            result.insertId,
            product.name,
            product.price,
            product.description ?? null,
            product.image ?? null,
            product.stock,
            product.category

        );
    }

    public async findById(id: number): Promise<Product | null> {
        const [rows]: any = await this.db.query(
            `
            SELECT product_id, product_name, product_price, product_description, product_image, stock, product_category
            FROM product
            WHERE product_id=?
            LIMIT 1
            `,
            [id]
        );
        if(rows.length===0){
            return null;
        }
        return this.mapRowToProduct(rows[0]);
    }

    public async findByCategory(category: string): Promise<Product[]> {
        const [rows]: any = await this.db.query(
            `
            SELECT product_id, product_name, product_price, product_description, product_image, stock, product_category
            FROM product
            WHERE product_category=?
            `,
            [category]
        );

        return rows.map((row: any) => this.mapRowToProduct(row));
    }

    public async delete(id: number): Promise<boolean> {
        const [result]: any = await this.db.query(
            `
            DELETE from product
            WHERE product_id = ?
            `,
            [id]
        );
        return result.affectedRows>0;
    }
    public async findAll(): Promise<Product[]> {
        const [rows]: any = await this.db.query(
            `
            SELECT product_id, product_name, product_price, product_description, product_image, stock, product_category
            FROM product
            `
        );
        return rows.map((row: any) => this.mapRowToProduct(row));
    }
    public async updateStock(id: number, stock: number): Promise<boolean> {
        const [result]: any = await this.db.query(
            `
            UPDATE product
            SET stock = ?
            WHERE product_id = ?
            `,
            [stock, id]
        );
        return result.affectedRows > 0;
    }
    public async search(searchTerm: string): Promise<Product[]> {
        const [rows]: any = await this.db.query(
            `
            SELECT product_id, product_name, product_price, product_description, product_image, stock, product_category
            FROM product
            WHERE product_name LIKE ?
            `,
            [`%${searchTerm}%`]
        );
        return rows.map((row: any) => this.mapRowToProduct(row));
    }

    private mapRowToProduct(row:any): Product{
        return new Product(
            row.product_id,
            row.product_name,
            Number(row.product_price),
            row.product_description,
            row.product_image,
            row.stock,
            row.product_category
        );
    }
}
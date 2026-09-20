import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { IProductImageRepository, ProductImageRecord } from "../../Domain/repositories/IProductImageRepository";
type Row = RowDataPacket & { product_image_id: number; product_id: number; image_url: string; alt_text: string; sort_order: number };
export class ProductImageRepository implements IProductImageRepository {
    public constructor(private db: Pool) {}
    public async add(productId: number, imageUrl: string, altText: string, sortOrder: number): Promise<ProductImageRecord> {
        const [result] = await this.db.query<ResultSetHeader>(`INSERT INTO product_images (product_id, image_url, alt_text, sort_order) VALUES (?, ?, ?, ?)`, [productId, imageUrl, altText, sortOrder]);
        return { id: result.insertId, productId, imageUrl, altText, sortOrder };
    }
    public async list(productId: number): Promise<ProductImageRecord[]> {
        const [rows] = await this.db.query<Row[]>(`SELECT product_image_id, product_id, image_url, alt_text, sort_order FROM product_images WHERE product_id = ? ORDER BY sort_order, product_image_id`, [productId]);
        return rows.map((row) => ({ id: row.product_image_id, productId: row.product_id, imageUrl: row.image_url, altText: row.alt_text, sortOrder: row.sort_order }));
    }
    public async remove(imageId: number): Promise<boolean> {
        const [result] = await this.db.query<ResultSetHeader>(`DELETE FROM product_images WHERE product_image_id = ?`, [imageId]);
        return result.affectedRows === 1;
    }
}

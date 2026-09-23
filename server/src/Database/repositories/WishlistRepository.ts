import { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { HttpError } from "../../Middleware/errorMiddleware";

export const WISHLIST_LIMIT = 200;
type IdRow = RowDataPacket & { product_id: number };
export type WishlistResult = { productIds: number[]; unmergedProductIds: number[] };

export class WishlistRepository {
    constructor(private db: Pool) {}

    private async ids(connection: Pool | PoolConnection, userId: number): Promise<number[]> {
        const [rows] = await connection.query<IdRow[]>(
            `SELECT w.product_id FROM user_wishlist w
             JOIN product p ON p.product_id = w.product_id AND p.is_active = TRUE
             WHERE w.user_id = ? ORDER BY w.created_at DESC, w.product_id DESC`, [userId]
        );
        return rows.map(row => row.product_id);
    }

    async list(userId: number): Promise<WishlistResult> {
        return { productIds: await this.ids(this.db, userId), unmergedProductIds: [] };
    }

    /** Serialize edits per account, including concurrent merges and clear/add. */
    async update(userId: number, operation: "add" | "merge" | "remove" | "clear", ids: number[] = []): Promise<WishlistResult> {
        const connection = await this.db.getConnection();
        try {
            await connection.beginTransaction();
            const [users] = await connection.query<RowDataPacket[]>(
                "SELECT user_id FROM users WHERE user_id = ? AND is_active = TRUE FOR UPDATE", [userId]
            );
            if (!users.length) throw new HttpError(401, "Nalog nije dostupan.");
            await connection.query(
                `DELETE w FROM user_wishlist w JOIN product p ON p.product_id = w.product_id
                 WHERE w.user_id = ? AND p.is_active = FALSE`, [userId]
            );
            const unmergedProductIds: number[] = [];
            if (operation === "clear") {
                await connection.query("DELETE FROM user_wishlist WHERE user_id = ?", [userId]);
            } else if (operation === "remove") {
                await connection.query("DELETE FROM user_wishlist WHERE user_id = ? AND product_id = ?", [userId, ids[0]]);
            } else if (ids.length) {
                const [available] = await connection.query<IdRow[]>(
                    "SELECT product_id FROM product WHERE product_id IN (?) AND is_active = TRUE", [ids]
                );
                const valid = new Set(available.map(row => row.product_id));
                if (operation === "add" && !valid.has(ids[0])) throw new HttpError(404, "Proizvod više nije dostupan.");
                const existing = new Set(await this.ids(connection, userId));
                for (const id of ids) {
                    if (!valid.has(id) || existing.has(id)) continue;
                    if (existing.size >= WISHLIST_LIMIT) {
                        if (operation === "add") throw new HttpError(409, `Možeš sačuvati najviše ${WISHLIST_LIMIT} favorita.`);
                        unmergedProductIds.push(id);
                        continue;
                    }
                    await connection.query("INSERT INTO user_wishlist (user_id, product_id) VALUES (?, ?)", [userId, id]);
                    existing.add(id);
                }
            }
            const productIds = await this.ids(connection, userId);
            await connection.commit();
            return { productIds, unmergedProductIds };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally { connection.release(); }
    }
}

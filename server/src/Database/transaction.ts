import { Pool, PoolConnection } from "mysql2/promise";
import { HttpError } from "../Middleware/errorMiddleware";

export async function runTransaction<T>(db: Pool, work: (connection: PoolConnection) => Promise<T>, maxAttempts = 4): Promise<T> {
    for (let attempt = 1; ; attempt++) {
        const connection = await db.getConnection();
        let committing = false;
        let destroyed = false;
        let retry = false;
        try {
            await connection.beginTransaction();
            const result = await work(connection);
            committing = true;
            await connection.commit();
            return result;
        } catch (error) {
            // A lost COMMIT acknowledgement is an uncertain outcome, never an
            // invitation to repeat financial/provider effects.
            if (committing) {
                destroyed = true;
                connection.destroy();
                throw error;
            }
            try { await connection.rollback(); }
            catch { destroyed = true; connection.destroy(); throw error; }
            retry = !committing && (error as { code?: string }).code === "ER_LOCK_DEADLOCK";
            if (!retry) throw error;
            if (attempt >= maxAttempts) throw new HttpError(503, "The operation is busy. Retry with the same Idempotency-Key.");
        } finally { if (!destroyed) connection.release(); }
        await new Promise(resolve => setTimeout(resolve, 15 * attempt + Math.floor(Math.random() * 35)));
    }
}

import { Pool, ResultSetHeader } from "mysql2/promise";
import { IAuditRepository } from "../../Domain/repositories/IAuditRepository";
export class AuditRepository implements IAuditRepository {
    public constructor(private db: Pool) {}
    public async create(entry: { actorUserId: number | null; action: string; entityType: string; entityId?: string | null; requestId?: string | null; ipAddress?: string | null; metadata?: Record<string, unknown> | null }): Promise<void> {
        await this.db.query<ResultSetHeader>(`INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, request_id, ip_address, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?)`, [entry.actorUserId, entry.action, entry.entityType, entry.entityId ?? null, entry.requestId ?? null, entry.ipAddress ?? null, entry.metadata ? JSON.stringify(entry.metadata) : null]);
    }
}

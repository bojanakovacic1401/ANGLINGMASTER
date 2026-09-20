export interface IAuditRepository {
    create(entry: { actorUserId: number | null; action: string; entityType: string; entityId?: string | null; requestId?: string | null; ipAddress?: string | null; metadata?: Record<string, unknown> | null }): Promise<void>;
}

import {
    Pool,
    PoolConnection,
    ResultSetHeader,
    RowDataPacket
} from "mysql2/promise";
import {
    AdminAuditFilters,
    AdminAuditLogItem,
    AdminDashboardMetrics,
    AdminOrderFilters,
    AdminOrderListItem,
    AdminPaymentFilters,
    AdminPaymentListItem,
    AdminProductFilters,
    AdminProductListItem,
    AdminRefundFilters,
    AdminRefundListItem,
    AdminShipmentFilters,
    AdminShipmentListItem,
    AdminUserDetail,
    AdminUserFilters,
    AdminUserListItem,
    AdminUserMutationResult,
    IAdminRepository,
    PageResult
} from "../../Domain/repositories/IAdminRepository";
import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../../Domain/enums/OrderStatus";
import {
    RefundOperation,
    RefundStatus
} from "../../Domain/enums/PaymentLifecycle";
import { ShipmentStatus } from "../../Domain/enums/Shipping";
import { UserRole } from "../../Domain/enums/UserRole";
import { searchTerms } from "../../utils/searchTerms";

type CountRow = RowDataPacket & { total: number };

type DashboardUserRow = RowDataPacket & {
    total: number;
    active: number;
    admins: number;
    unverified: number;
};

type DashboardProductRow = RowDataPacket & {
    total: number;
    active: number;
    inactive: number;
    out_of_stock: number;
    low_stock: number;
};

type DashboardOrderRow = RowDataPacket & {
    total: number;
    pending: number;
    processing: number;
    delivered: number;
    cancelled: number;
    created_today: number;
    created_last_7_days: number;
};

type DashboardOrderTrendRow = RowDataPacket & {
    order_date: string;
    order_count: number;
    order_value: string | null;
};

type DashboardMoneyRow = RowDataPacket & {
    gross_captured: string | null;
    successful_refunds: string | null;
    net_captured: string | null;
};

type DashboardOpsRow = RowDataPacket & {
    pending_refunds: number;
    failed_emails: number;
    failed_fiscal_jobs: number;
    shipment_exceptions: number;
    unresolved_reconciliations: number;
};

type AdminUserRow = RowDataPacket & {
    user_id: number;
    name: string;
    lastname: string;
    username: string;
    email: string;
    avatar_url: string | null;
    role: UserRole;
    is_active: number | boolean;
    deactivated_at: Date | null;
    email_verified_at: Date | null;
    mfa_enabled: number | boolean;
    created_at: Date;
    updated_at: Date;
};

type AdminUserDetailRow = AdminUserRow & {
    active_session_count: number;
    order_count: number;
};

type UserSecurityRow = RowDataPacket & {
    user_id: number;
    role: UserRole;
    is_active: number | boolean;
    email_verified_at: Date | null;
    mfa_enabled: number | boolean;
};

type AdminProductRow = RowDataPacket & {
    product_id: number;
    sku: string;
    product_name: string;
    product_price: string;
    discount_percent: number;
    stock: number;
    product_category: string;
    fiscal_tax_label: string | null;
    product_image: string | null;
    is_featured: number | boolean;
    featured_sort_order: number;
    is_active: number | boolean;
    created_at: Date;
    updated_at: Date;
};

type AdminOrderRow = RowDataPacket & {
    order_id: number;
    order_number: string;
    user_id: number | null;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    total_amount: string;
    currency: string;
    status: OrderStatus;
    payment_status: PaymentStatus;
    payment_method: PaymentMethod;
    shipping_method: ShippingMethod;
    created_at: Date;
    updated_at: Date;
};

type AdminPaymentRow = RowDataPacket & {
    payment_id: number;
    order_id: number;
    order_number: string;
    provider: string;
    provider_payment_id: string | null;
    amount: string;
    currency: string;
    status: PaymentStatus;
    failure_reason: string | null;
    paid_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

type AdminRefundRow = RowDataPacket & {
    refund_id: number;
    payment_id: number;
    order_id: number;
    order_number: string;
    provider_refund_id: string | null;
    operation: RefundOperation;
    execution_mode: "automatic" | "manual";
    amount: string;
    currency: string;
    reason: string | null;
    status: RefundStatus;
    failure_reason: string | null;
    created_at: Date;
    updated_at: Date;
};

type AdminShipmentRow = RowDataPacket & {
    shipment_id: number;
    order_id: number;
    order_number: string;
    provider: string;
    carrier: string;
    tracking_number: string;
    tracking_url: string | null;
    status: ShipmentStatus;
    is_current: number | boolean;
    last_event_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

type AdminAuditRow = RowDataPacket & {
    audit_log_id: number;
    actor_user_id: number | null;
    actor_email: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    request_id: string | null;
    ip_address: string | null;
    metadata_json: string | Record<string, unknown> | null;
    created_at: Date;
};

export class AdminRepository implements IAdminRepository {
    public constructor(private db: Pool) {}

    public async getDashboard(
        lowStockThreshold: number
    ): Promise<AdminDashboardMetrics> {
        const [
            [userRows],
            [productRows],
            [orderRows],
            [trendRows],
            [moneyRows],
            [opsRows]
        ] = await Promise.all([
            this.db.query<DashboardUserRow[]>(
                `SELECT
                    COUNT(*) AS total,
                    SUM(is_active = TRUE) AS active,
                    SUM(role = 'admin' AND is_active = TRUE) AS admins,
                    SUM(email_verified_at IS NULL) AS unverified
                 FROM users`
            ),
            this.db.query<DashboardProductRow[]>(
                `SELECT
                    COUNT(*) AS total,
                    SUM(p.is_active = TRUE) AS active,
                    SUM(p.is_active = FALSE) AS inactive,
                    SUM(p.is_active = TRUE AND (
                        CASE WHEN EXISTS (
                            SELECT 1 FROM product_variants pvx
                            WHERE pvx.product_id = p.product_id AND pvx.is_active = TRUE
                        ) THEN COALESCE((
                            SELECT SUM(pvs.stock) FROM product_variants pvs
                            WHERE pvs.product_id = p.product_id AND pvs.is_active = TRUE
                        ), 0) ELSE p.stock END
                    ) = 0) AS out_of_stock,
                    SUM(p.is_active = TRUE AND (
                        CASE WHEN EXISTS (
                            SELECT 1 FROM product_variants pvx
                            WHERE pvx.product_id = p.product_id AND pvx.is_active = TRUE
                        ) THEN COALESCE((
                            SELECT SUM(pvs.stock) FROM product_variants pvs
                            WHERE pvs.product_id = p.product_id AND pvs.is_active = TRUE
                        ), 0) ELSE p.stock END
                    ) > 0 AND (
                        CASE WHEN EXISTS (
                            SELECT 1 FROM product_variants pvx
                            WHERE pvx.product_id = p.product_id AND pvx.is_active = TRUE
                        ) THEN COALESCE((
                            SELECT SUM(pvs.stock) FROM product_variants pvs
                            WHERE pvs.product_id = p.product_id AND pvs.is_active = TRUE
                        ), 0) ELSE p.stock END
                    ) <= ?) AS low_stock
                 FROM product p`,
                [lowStockThreshold]
            ),
            this.db.query<DashboardOrderRow[]>(
                `SELECT
                    COUNT(*) AS total,
                    SUM(status IN ('pending','confirmed')) AS pending,
                    SUM(status = 'processing') AS processing,
                    SUM(status = 'delivered') AS delivered,
                    SUM(status = 'cancelled') AS cancelled,
                    SUM(created_at >= CURRENT_DATE()) AS created_today,
                    SUM(created_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY)) AS created_last_7_days
                 FROM orders`
            ),
            this.db.query<DashboardOrderTrendRow[]>(
                `SELECT
                    DATE_FORMAT(created_at, '%Y-%m-%d') AS order_date,
                    COUNT(*) AS order_count,
                    COALESCE(SUM(total_amount), 0) AS order_value
                 FROM orders
                 WHERE created_at >= DATE_SUB(CURRENT_DATE(), INTERVAL 13 DAY)
                 GROUP BY order_date
                 ORDER BY order_date ASC`
            ),
            this.db.query<DashboardMoneyRow[]>(
                `SELECT
                    totals.gross_captured,
                    totals.successful_refunds,
                    (totals.gross_captured - totals.successful_refunds) AS net_captured
                 FROM (
                    SELECT
                        (
                            SELECT COALESCE(SUM(amount), 0)
                            FROM payments
                            WHERE status IN ('paid','partially_refunded','refunded')
                        ) AS gross_captured,
                        (
                            SELECT COALESCE(SUM(amount), 0)
                            FROM refunds
                            WHERE status = 'succeeded'
                        ) AS successful_refunds
                 ) totals`
            ),
            this.db.query<DashboardOpsRow[]>(
                `SELECT
                    (SELECT COUNT(*) FROM refunds WHERE status = 'pending') AS pending_refunds,
                    (SELECT COUNT(*) FROM email_outbox WHERE status = 'failed') AS failed_emails,
                    (
                        (SELECT COUNT(*) FROM fiscal_jobs WHERE status = 'failed') +
                        (SELECT COUNT(*) FROM fiscal_refund_jobs WHERE status = 'failed')
                    ) AS failed_fiscal_jobs,
                    (
                        SELECT COUNT(*)
                        FROM shipments
                        WHERE is_current = TRUE
                          AND status = 'exception'
                    ) AS shipment_exceptions,
                    (
                        SELECT COUNT(*)
                        FROM payment_reconciliation_jobs
                        WHERE status <> 'resolved'
                    ) AS unresolved_reconciliations`
            )
        ]);

        const users = userRows[0] ?? {
            total: 0,
            active: 0,
            admins: 0,
            unverified: 0
        };
        const products = productRows[0] ?? {
            total: 0,
            active: 0,
            inactive: 0,
            out_of_stock: 0,
            low_stock: 0
        };
        const orders = orderRows[0] ?? {
            total: 0,
            pending: 0,
            processing: 0,
            delivered: 0,
            cancelled: 0,
            created_today: 0,
            created_last_7_days: 0
        };
        const money = moneyRows[0] ?? {
            gross_captured: "0.00",
            successful_refunds: "0.00",
            net_captured: "0.00"
        };
        const operations = opsRows[0] ?? {
            pending_refunds: 0,
            failed_emails: 0,
            failed_fiscal_jobs: 0,
            shipment_exceptions: 0,
            unresolved_reconciliations: 0
        };

        return {
            users: {
                total: Number(users.total ?? 0),
                active: Number(users.active ?? 0),
                admins: Number(users.admins ?? 0),
                unverified: Number(users.unverified ?? 0)
            },
            products: {
                total: Number(products.total ?? 0),
                active: Number(products.active ?? 0),
                inactive: Number(products.inactive ?? 0),
                outOfStock: Number(products.out_of_stock ?? 0),
                lowStock: Number(products.low_stock ?? 0)
            },
            orders: {
                total: Number(orders.total ?? 0),
                pending: Number(orders.pending ?? 0),
                processing: Number(orders.processing ?? 0),
                delivered: Number(orders.delivered ?? 0),
                cancelled: Number(orders.cancelled ?? 0),
                createdToday: Number(orders.created_today ?? 0),
                createdLast7Days: Number(orders.created_last_7_days ?? 0)
            },
            orderTrend: trendRows.map((row) => ({
                date: String(row.order_date).slice(0, 10),
                orders: Number(row.order_count ?? 0),
                orderValue: String(row.order_value ?? "0.00")
            })),
            money: {
                providerGrossCaptured: String(money.gross_captured ?? "0.00"),
                successfulRefunds: String(money.successful_refunds ?? "0.00"),
                providerNetCaptured: String(money.net_captured ?? "0.00")
            },
            operations: {
                pendingRefunds: Number(operations.pending_refunds ?? 0),
                failedEmails: Number(operations.failed_emails ?? 0),
                failedFiscalJobs: Number(operations.failed_fiscal_jobs ?? 0),
                shipmentExceptions: Number(operations.shipment_exceptions ?? 0),
                unresolvedPaymentReconciliations: Number(
                    operations.unresolved_reconciliations ?? 0
                )
            }
        };
    }

    public async listUsers(
        filters: AdminUserFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminUserListItem>> {
        const where: string[] = [];
        const params: unknown[] = [];

        if (filters.search) {
            where.push(`(
                name LIKE ? OR
                lastname LIKE ? OR
                username LIKE ? OR
                email LIKE ?
            )`);
            const like = `%${filters.search}%`;
            params.push(like, like, like, like);
        }

        if (filters.role) {
            where.push("role = ?");
            params.push(filters.role);
        }

        if (filters.isActive !== undefined) {
            where.push("is_active = ?");
            params.push(filters.isActive);
        }

        if (filters.emailVerified !== undefined) {
            where.push(
                filters.emailVerified
                    ? "email_verified_at IS NOT NULL"
                    : "email_verified_at IS NULL"
            );
        }

        const clause = this.whereClause(where);

        const [rows] = await this.db.query<AdminUserRow[]>(
            `SELECT
                user_id,
                name,
                lastname,
                username,
                email,
                avatar_url,
                role,
                is_active,
                deactivated_at,
                email_verified_at,
                mfa_enabled,
                created_at,
                updated_at
             FROM users
             ${clause}
             ORDER BY created_at DESC, user_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await this.db.query<CountRow[]>(
            `SELECT COUNT(*) AS total
             FROM users
             ${clause}`,
            params
        );

        return {
            items: rows.map((row) => this.mapUser(row)),
            total: Number(countRows[0]?.total ?? 0)
        };
    }

    public async getUserDetail(
        userId: number
    ): Promise<AdminUserDetail | null> {
        const [rows] = await this.db.query<AdminUserDetailRow[]>(
            `SELECT
                u.user_id,
                u.name,
                u.lastname,
                u.username,
                u.email,
                u.avatar_url,
                u.role,
                u.is_active,
                u.deactivated_at,
                u.email_verified_at,
                u.mfa_enabled,
                u.created_at,
                u.updated_at,
                (
                    SELECT COUNT(*)
                    FROM user_sessions s
                    WHERE s.user_id = u.user_id
                      AND s.revoked_at IS NULL
                      AND s.expires_at > CURRENT_TIMESTAMP
                ) AS active_session_count,
                (
                    SELECT COUNT(*)
                    FROM orders o
                    WHERE o.user_id = u.user_id
                ) AS order_count
             FROM users u
             WHERE u.user_id = ?
             LIMIT 1`,
            [userId]
        );

        if (rows.length === 0) {
            return null;
        }

        return {
            ...this.mapUser(rows[0]),
            activeSessionCount: Number(rows[0].active_session_count ?? 0),
            orderCount: Number(rows[0].order_count ?? 0)
        };
    }

    public async setUserActiveSafely(
        actorUserId: number,
        targetUserId: number,
        isActive: boolean,
        requestId: string | null = null,
        ipAddress: string | null = null
    ): Promise<AdminUserMutationResult> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            // Serialize admin account mutations in a consistent lock order.
            // This protects the "last active admin" invariant under concurrency.
            const activeAdminCount = await this.lockActiveAdmins(connection);
            const target = await this.lockUser(connection, targetUserId);

            if (!target) {
                await connection.rollback();
                return "not_found";
            }

            if (Boolean(target.is_active) === isActive) {
                await connection.commit();
                return "no_change";
            }

            if (
                !isActive &&
                target.role === UserRole.ADMIN &&
                Boolean(target.is_active)
            ) {
                if (activeAdminCount <= 1) {
                    await connection.rollback();
                    return "last_active_admin";
                }
            }

            if (
                isActive &&
                target.role === UserRole.ADMIN &&
                (
                    !target.email_verified_at ||
                    !Boolean(target.mfa_enabled)
                )
            ) {
                await connection.rollback();
                return "admin_security_requirements";
            }

            await connection.query<ResultSetHeader>(
                `UPDATE users
                 SET is_active = ?,
                     deactivated_at = CASE
                         WHEN ? = TRUE THEN NULL
                         ELSE COALESCE(deactivated_at, CURRENT_TIMESTAMP)
                     END
                 WHERE user_id = ?`,
                [isActive, isActive, targetUserId]
            );

            await connection.query<ResultSetHeader>(
                `UPDATE user_sessions
                 SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP),
                     revoked_reason = COALESCE(revoked_reason, ?)
                 WHERE user_id = ?
                   AND revoked_at IS NULL`,
                [
                    isActive
                        ? "admin_account_reactivated"
                        : "admin_account_deactivated",
                    targetUserId
                ]
            );

            await this.insertAudit(connection, {
                actorUserId,
                action: isActive
                    ? "admin.user.reactivated"
                    : "admin.user.deactivated",
                entityType: "user",
                entityId: String(targetUserId),
                requestId,
                ipAddress,
                metadata: {
                    previousActive: Boolean(target.is_active),
                    newActive: isActive,
                    targetRole: target.role
                }
            });

            await connection.commit();
            return "updated";
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async setUserRoleSafely(
        actorUserId: number,
        targetUserId: number,
        role: UserRole,
        requestId: string | null = null,
        ipAddress: string | null = null
    ): Promise<AdminUserMutationResult> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            // Serialize admin account mutations in a consistent lock order.
            // This protects the "last active admin" invariant under concurrency.
            const activeAdminCount = await this.lockActiveAdmins(connection);
            const target = await this.lockUser(connection, targetUserId);

            if (!target) {
                await connection.rollback();
                return "not_found";
            }

            if (target.role === role) {
                await connection.commit();
                return "no_change";
            }

            if (
                role === UserRole.ADMIN &&
                (
                    !Boolean(target.is_active) ||
                    !target.email_verified_at ||
                    !Boolean(target.mfa_enabled)
                )
            ) {
                await connection.rollback();
                return "admin_security_requirements";
            }

            if (
                target.role === UserRole.ADMIN &&
                role !== UserRole.ADMIN &&
                Boolean(target.is_active)
            ) {
                if (activeAdminCount <= 1) {
                    await connection.rollback();
                    return "last_active_admin";
                }
            }

            await connection.query<ResultSetHeader>(
                `UPDATE users
                 SET role = ?
                 WHERE user_id = ?`,
                [role, targetUserId]
            );

            await connection.query<ResultSetHeader>(
                `UPDATE user_sessions
                 SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP),
                     revoked_reason = COALESCE(revoked_reason, 'admin_role_changed')
                 WHERE user_id = ?
                   AND revoked_at IS NULL`,
                [targetUserId]
            );

            await this.insertAudit(connection, {
                actorUserId,
                action: "admin.user.role_changed",
                entityType: "user",
                entityId: String(targetUserId),
                requestId,
                ipAddress,
                metadata: {
                    previousRole: target.role,
                    newRole: role
                }
            });

            await connection.commit();
            return "updated";
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async revokeUserSessionsWithAudit(
        actorUserId: number,
        targetUserId: number,
        requestId: string | null = null,
        ipAddress: string | null = null
    ): Promise<number | null> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const target = await this.lockUser(connection, targetUserId);

            if (!target) {
                await connection.rollback();
                return null;
            }

            const [result] = await connection.query<ResultSetHeader>(
                `UPDATE user_sessions
                 SET revoked_at = CURRENT_TIMESTAMP,
                     revoked_reason = 'admin_revoked'
                 WHERE user_id = ?
                   AND revoked_at IS NULL`,
                [targetUserId]
            );

            await this.insertAudit(connection, {
                actorUserId,
                action: "admin.user.sessions_revoked",
                entityType: "user",
                entityId: String(targetUserId),
                requestId,
                ipAddress,
                metadata: {
                    revokedSessions: result.affectedRows
                }
            });

            await connection.commit();
            return result.affectedRows;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async listProducts(
        filters: AdminProductFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminProductListItem>> {
        const where: string[] = [];
        const params: unknown[] = [];
        const effectiveStock = `CASE WHEN EXISTS (SELECT 1 FROM product_variants pvx WHERE pvx.product_id = p.product_id AND pvx.is_active = TRUE)
            THEN COALESCE((SELECT SUM(pvs.stock) FROM product_variants pvs WHERE pvs.product_id = p.product_id AND pvs.is_active = TRUE), 0)
            ELSE p.stock END`;

        if (filters.search) {
            const terms = searchTerms(filters.search);
            const termCondition = `(
                LOCATE(LOWER(?), LOWER(COALESCE(p.sku, ''))) > 0 OR
                LOCATE(LOWER(?), LOWER(COALESCE(p.product_name, ''))) > 0 OR
                LOCATE(LOWER(?), LOWER(COALESCE(p.product_category, ''))) > 0 OR
                LOCATE(LOWER(?), LOWER(COALESCE(p.product_description, ''))) > 0 OR
                EXISTS (
                    SELECT 1
                    FROM product_variants pv
                    WHERE pv.product_id = p.product_id
                      AND (
                        LOCATE(LOWER(?), LOWER(COALESCE(pv.sku, ''))) > 0 OR
                        LOCATE(LOWER(?), LOWER(COALESCE(pv.aroma, ''))) > 0 OR
                        LOCATE(LOWER(?), LOWER(COALESCE(pv.size_label, ''))) > 0 OR
                        LOCATE(LOWER(?), LOWER(COALESCE(pv.package_label, ''))) > 0
                      )
                ) OR
                EXISTS (
                    SELECT 1
                    FROM product_category_map pcm
                    INNER JOIN product_categories pc ON pc.category_id = pcm.category_id
                    WHERE pcm.product_id = p.product_id
                      AND LOCATE(LOWER(?), LOWER(COALESCE(pc.name, ''))) > 0
                )
            )`;

            if (terms.length) {
                where.push(terms.map(() => termCondition).join(" AND "));
                for (const term of terms) {
                    params.push(...Array(9).fill(term));
                }
            }
        }

        if (filters.category) {
            where.push(`(p.product_category = ? OR EXISTS (
                SELECT 1 FROM product_category_map pcm
                INNER JOIN product_categories pc ON pc.category_id = pcm.category_id
                WHERE pcm.product_id = p.product_id AND pc.name = ?
            ))`);
            params.push(filters.category, filters.category);
        }

        if (filters.isActive !== undefined) {
            where.push("p.is_active = ?");
            params.push(filters.isActive);
        }

        switch (filters.stockState) {
            case "in_stock":
                where.push(`${effectiveStock} > 0`);
                break;
            case "out_of_stock":
                where.push(`${effectiveStock} = 0`);
                break;
            case "low_stock":
                where.push(`${effectiveStock} > 0 AND ${effectiveStock} <= ?`);
                params.push(filters.lowStockThreshold);
                break;
            default:
                break;
        }

        const clause = this.whereClause(where);

        const [rows] = await this.db.query<AdminProductRow[]>(
            `SELECT
                p.product_id,
                p.sku,
                p.product_name,
                COALESCE((SELECT MIN(pvp.price) FROM product_variants pvp WHERE pvp.product_id = p.product_id AND pvp.is_active = TRUE), p.product_price) AS product_price,
                p.discount_percent,
                ${effectiveStock} AS stock,
                p.product_category,
                p.fiscal_tax_label,
                COALESCE(
                    (
                        SELECT pi.image_url
                        FROM product_images pi
                        WHERE pi.product_id = p.product_id
                          AND pi.display_theme <> 'featured'
                        ORDER BY pi.sort_order ASC, pi.product_image_id ASC
                        LIMIT 1
                    ),
                    p.product_image
                ) AS product_image,
                p.is_featured,
                p.featured_sort_order,
                p.is_active,
                p.created_at,
                p.updated_at
             FROM product p
             ${clause}
             ORDER BY p.created_at DESC, p.product_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await this.db.query<CountRow[]>(
            `SELECT COUNT(*) AS total FROM product p ${clause}`,
            params
        );

        return {
            items: rows.map((row) => ({
                id: row.product_id,
                sku: row.sku,
                name: row.product_name,
                price: row.product_price,
                discountPercent: Number(row.discount_percent ?? 0),
                stock: row.stock,
                category: row.product_category,
                fiscalTaxLabel: row.fiscal_tax_label,
                image: row.product_image,
                isFeatured: Boolean(row.is_featured),
                featuredSortOrder: row.featured_sort_order,
                isActive: Boolean(row.is_active),
                createdAt: row.created_at,
                updatedAt: row.updated_at
            })),
            total: Number(countRows[0]?.total ?? 0)
        };
    }

    public async setProductActiveWithAudit(
        actorUserId: number,
        productId: number,
        isActive: boolean,
        requestId: string | null = null,
        ipAddress: string | null = null
    ): Promise<"updated" | "no_change" | "not_found"> {
        const connection = await this.db.getConnection();

        try {
            await connection.beginTransaction();

            const [rows] = await connection.query<
                (RowDataPacket & { is_active: number | boolean })[]
            >(
                `SELECT is_active
                 FROM product
                 WHERE product_id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [productId]
            );

            if (rows.length === 0) {
                await connection.rollback();
                return "not_found";
            }

            if (Boolean(rows[0].is_active) === isActive) {
                await connection.commit();
                return "no_change";
            }

            await connection.query<ResultSetHeader>(
                `UPDATE product
                 SET is_active = ?
                 WHERE product_id = ?`,
                [isActive, productId]
            );

            await this.insertAudit(connection, {
                actorUserId,
                action: isActive
                    ? "admin.product.reactivated"
                    : "admin.product.deactivated",
                entityType: "product",
                entityId: String(productId),
                requestId,
                ipAddress,
                metadata: {
                    previousActive: Boolean(rows[0].is_active),
                    newActive: isActive
                }
            });

            await connection.commit();
            return "updated";
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    public async listOrders(
        filters: AdminOrderFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminOrderListItem>> {
        const where: string[] = [];
        const params: unknown[] = [];

        if (filters.search) {
            where.push(`(
                order_number LIKE ? OR
                customer_name LIKE ? OR
                customer_email LIKE ? OR
                customer_phone LIKE ?
            )`);
            const like = `%${filters.search}%`;
            params.push(like, like, like, like);
        }

        if (filters.status) {
            where.push("status = ?");
            params.push(filters.status);
        }

        if (filters.paymentStatus) {
            where.push("payment_status = ?");
            params.push(filters.paymentStatus);
        }

        if (filters.paymentMethod) {
            where.push("payment_method = ?");
            params.push(filters.paymentMethod);
        }

        if (filters.shippingMethod) {
            where.push("shipping_method = ?");
            params.push(filters.shippingMethod);
        }

        const clause = this.whereClause(where);

        const [rows] = await this.db.query<AdminOrderRow[]>(
            `SELECT
                order_id,
                order_number,
                user_id,
                customer_name,
                customer_email,
                customer_phone,
                total_amount,
                currency,
                status,
                payment_status,
                payment_method,
                shipping_method,
                created_at,
                updated_at
             FROM orders
             ${clause}
             ORDER BY created_at DESC, order_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await this.db.query<CountRow[]>(
            `SELECT COUNT(*) AS total
             FROM orders
             ${clause}`,
            params
        );

        return {
            items: rows.map((row) => ({
                id: row.order_id,
                orderNumber: row.order_number,
                userId: row.user_id,
                customerName: row.customer_name,
                customerEmail: row.customer_email,
                customerPhone: row.customer_phone,
                totalAmount: row.total_amount,
                currency: row.currency,
                status: row.status,
                paymentStatus: row.payment_status,
                paymentMethod: row.payment_method,
                shippingMethod: row.shipping_method,
                createdAt: row.created_at,
                updatedAt: row.updated_at
            })),
            total: Number(countRows[0]?.total ?? 0)
        };
    }

    public async listPayments(
        filters: AdminPaymentFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminPaymentListItem>> {
        const where: string[] = [];
        const params: unknown[] = [];

        if (filters.orderId !== undefined) {
            where.push("p.order_id = ?");
            params.push(filters.orderId);
        }

        if (filters.status) {
            where.push("p.status = ?");
            params.push(filters.status);
        }

        if (filters.provider) {
            where.push("p.provider = ?");
            params.push(filters.provider);
        }

        const clause = this.whereClause(where);

        const [rows] = await this.db.query<AdminPaymentRow[]>(
            `SELECT
                p.payment_id,
                p.order_id,
                o.order_number,
                p.provider,
                p.provider_payment_id,
                p.amount,
                p.currency,
                p.status,
                p.failure_reason,
                p.paid_at,
                p.created_at,
                p.updated_at
             FROM payments p
             INNER JOIN orders o
                ON o.order_id = p.order_id
             ${clause}
             ORDER BY p.created_at DESC, p.payment_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await this.db.query<CountRow[]>(
            `SELECT COUNT(*) AS total
             FROM payments p
             INNER JOIN orders o
                ON o.order_id = p.order_id
             ${clause}`,
            params
        );

        return {
            items: rows.map((row) => ({
                id: row.payment_id,
                orderId: row.order_id,
                orderNumber: row.order_number,
                provider: row.provider,
                providerPaymentId: row.provider_payment_id,
                amount: row.amount,
                currency: row.currency,
                status: row.status,
                failureReason: row.failure_reason,
                paidAt: row.paid_at,
                createdAt: row.created_at,
                updatedAt: row.updated_at
            })),
            total: Number(countRows[0]?.total ?? 0)
        };
    }

    public async listRefunds(
        filters: AdminRefundFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminRefundListItem>> {
        const where: string[] = [];
        const params: unknown[] = [];

        if (filters.orderId !== undefined) {
            where.push("p.order_id = ?");
            params.push(filters.orderId);
        }

        if (filters.status) {
            where.push("r.status = ?");
            params.push(filters.status);
        }

        if (filters.operation) {
            where.push("r.operation = ?");
            params.push(filters.operation);
        }

        if (filters.executionMode) {
            where.push("r.execution_mode = ?");
            params.push(filters.executionMode);
        }

        const clause = this.whereClause(where);

        const [rows] = await this.db.query<AdminRefundRow[]>(
            `SELECT
                r.refund_id,
                r.payment_id,
                p.order_id,
                o.order_number,
                r.provider_refund_id,
                r.operation,
                r.execution_mode,
                r.amount,
                r.currency,
                r.reason,
                r.status,
                r.failure_reason,
                r.created_at,
                r.updated_at
             FROM refunds r
             INNER JOIN payments p
                ON p.payment_id = r.payment_id
             INNER JOIN orders o
                ON o.order_id = p.order_id
             ${clause}
             ORDER BY r.created_at DESC, r.refund_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await this.db.query<CountRow[]>(
            `SELECT COUNT(*) AS total
             FROM refunds r
             INNER JOIN payments p
                ON p.payment_id = r.payment_id
             INNER JOIN orders o
                ON o.order_id = p.order_id
             ${clause}`,
            params
        );

        return {
            items: rows.map((row) => ({
                id: row.refund_id,
                paymentId: row.payment_id,
                orderId: row.order_id,
                orderNumber: row.order_number,
                providerRefundId: row.provider_refund_id,
                operation: row.operation,
                executionMode: row.execution_mode,
                amount: row.amount,
                currency: row.currency,
                reason: row.reason,
                status: row.status,
                failureReason: row.failure_reason,
                createdAt: row.created_at,
                updatedAt: row.updated_at
            })),
            total: Number(countRows[0]?.total ?? 0)
        };
    }

    public async listShipments(
        filters: AdminShipmentFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminShipmentListItem>> {
        const where: string[] = [];
        const params: unknown[] = [];

        if (filters.orderId !== undefined) {
            where.push("s.order_id = ?");
            params.push(filters.orderId);
        }

        if (filters.status) {
            where.push("s.status = ?");
            params.push(filters.status);
        }

        if (filters.carrier) {
            where.push("s.carrier = ?");
            params.push(filters.carrier);
        }

        const clause = this.whereClause(where);

        const [rows] = await this.db.query<AdminShipmentRow[]>(
            `SELECT
                s.shipment_id,
                s.order_id,
                o.order_number,
                s.provider,
                s.carrier,
                s.tracking_number,
                s.tracking_url,
                s.status,
                s.is_current,
                s.last_event_at,
                s.created_at,
                s.updated_at
             FROM shipments s
             INNER JOIN orders o
                ON o.order_id = s.order_id
             ${clause}
             ORDER BY s.created_at DESC, s.shipment_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await this.db.query<CountRow[]>(
            `SELECT COUNT(*) AS total
             FROM shipments s
             INNER JOIN orders o
                ON o.order_id = s.order_id
             ${clause}`,
            params
        );

        return {
            items: rows.map((row) => ({
                id: row.shipment_id,
                orderId: row.order_id,
                orderNumber: row.order_number,
                provider: row.provider,
                carrier: row.carrier,
                trackingNumber: row.tracking_number,
                trackingUrl: row.tracking_url,
                status: row.status,
                isCurrent: Boolean(row.is_current),
                lastEventAt: row.last_event_at,
                createdAt: row.created_at,
                updatedAt: row.updated_at
            })),
            total: Number(countRows[0]?.total ?? 0)
        };
    }

    public async listAuditLogs(
        filters: AdminAuditFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminAuditLogItem>> {
        const where: string[] = [];
        const params: unknown[] = [];

        if (filters.actorUserId !== undefined) {
            where.push("a.actor_user_id = ?");
            params.push(filters.actorUserId);
        }

        if (filters.action) {
            where.push("a.action LIKE ?");
            params.push(`%${filters.action}%`);
        }

        if (filters.entityType) {
            where.push("a.entity_type = ?");
            params.push(filters.entityType);
        }

        if (filters.entityId) {
            where.push("a.entity_id = ?");
            params.push(filters.entityId);
        }

        const clause = this.whereClause(where);

        const [rows] = await this.db.query<AdminAuditRow[]>(
            `SELECT
                a.audit_log_id,
                a.actor_user_id,
                u.email AS actor_email,
                a.action,
                a.entity_type,
                a.entity_id,
                a.request_id,
                a.ip_address,
                a.metadata_json,
                a.created_at
             FROM audit_logs a
             LEFT JOIN users u
                ON u.user_id = a.actor_user_id
             ${clause}
             ORDER BY a.created_at DESC, a.audit_log_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countRows] = await this.db.query<CountRow[]>(
            `SELECT COUNT(*) AS total
             FROM audit_logs a
             ${clause}`,
            params
        );

        return {
            items: rows.map((row) => ({
                id: row.audit_log_id,
                actorUserId: row.actor_user_id,
                actorEmail: row.actor_email,
                action: row.action,
                entityType: row.entity_type,
                entityId: row.entity_id,
                requestId: row.request_id,
                ipAddress: row.ip_address,
                metadata: this.parseMetadata(row.metadata_json),
                createdAt: row.created_at
            })),
            total: Number(countRows[0]?.total ?? 0)
        };
    }

    private mapUser(row: AdminUserRow): AdminUserListItem {
        return {
            id: row.user_id,
            name: row.name,
            lastname: row.lastname,
            username: row.username,
            email: row.email,
            avatarUrl: row.avatar_url,
            role: row.role,
            isActive: Boolean(row.is_active),
            emailVerifiedAt: row.email_verified_at,
            mfaEnabled: Boolean(row.mfa_enabled),
            deactivatedAt: row.deactivated_at,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }

    private async lockUser(
        connection: PoolConnection,
        userId: number
    ): Promise<UserSecurityRow | null> {
        const [rows] = await connection.query<UserSecurityRow[]>(
            `SELECT
                user_id,
                role,
                is_active,
                email_verified_at,
                mfa_enabled
             FROM users
             WHERE user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );

        return rows[0] ?? null;
    }

    private async lockActiveAdmins(
        connection: PoolConnection
    ): Promise<number> {
        const [rows] = await connection.query<RowDataPacket[]>(
            `SELECT user_id
             FROM users
             WHERE role = 'admin'
               AND is_active = TRUE
             FOR UPDATE`
        );

        return rows.length;
    }

    private async insertAudit(
        connection: PoolConnection,
        entry: {
            actorUserId: number;
            action: string;
            entityType: string;
            entityId: string | null;
            requestId: string | null;
            ipAddress: string | null;
            metadata: Record<string, unknown>;
        }
    ): Promise<void> {
        await connection.query<ResultSetHeader>(
            `INSERT INTO audit_logs
                (
                    actor_user_id,
                    action,
                    entity_type,
                    entity_id,
                    request_id,
                    ip_address,
                    metadata_json
                )
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                entry.actorUserId,
                entry.action,
                entry.entityType,
                entry.entityId,
                entry.requestId,
                entry.ipAddress,
                JSON.stringify(entry.metadata)
            ]
        );
    }

    private whereClause(parts: string[]): string {
        return parts.length > 0
            ? `WHERE ${parts.join(" AND ")}`
            : "";
    }

    private parseMetadata(
        value: string | Record<string, unknown> | null
    ): Record<string, unknown> | null {
        if (!value) {
            return null;
        }

        if (typeof value === "object") {
            return value;
        }

        try {
            const parsed: unknown = JSON.parse(value);
            return (
                typeof parsed === "object" &&
                parsed !== null &&
                !Array.isArray(parsed)
            )
                ? parsed as Record<string, unknown>
                : null;
        } catch {
            return null;
        }
    }
}

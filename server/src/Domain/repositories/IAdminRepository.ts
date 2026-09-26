import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../enums/OrderStatus";
import {
    RefundOperation,
    RefundStatus
} from "../enums/PaymentLifecycle";
import { ShipmentStatus } from "../enums/Shipping";
import { UserRole } from "../enums/UserRole";

export type AdminDashboardMetrics = {
    users: {
        total: number;
        active: number;
        admins: number;
        unverified: number;
    };
    products: {
        total: number;
        active: number;
        inactive: number;
        outOfStock: number;
        lowStock: number;
    };
    orders: {
        total: number;
        pending: number;
        processing: number;
        delivered: number;
        cancelled: number;
        createdToday: number;
        createdLast7Days: number;
    };
    orderTrend: Array<{
        date: string;
        orders: number;
        orderValue: string;
    }>;
    money: {
        providerGrossCaptured: string;
        successfulRefunds: string;
        providerNetCaptured: string;
    };
    operations: {
        pendingRefunds: number;
        failedEmails: number;
        failedFiscalJobs: number;
        shipmentExceptions: number;
        unresolvedPaymentReconciliations: number;
    };
};

export type AdminUserListItem = {
    id: number;
    name: string;
    lastname: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    role: UserRole;
    isActive: boolean;
    emailVerifiedAt: Date | null;
    mfaEnabled: boolean;
    deactivatedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

export type AdminUserDetail = AdminUserListItem & {
    activeSessionCount: number;
    orderCount: number;
};

export type AdminProductListItem = {
    id: number;
    sku: string;
    name: string;
    price: string;
    discountPercent: number;
    stock: number;
    category: string;
    fiscalTaxLabel: string | null;
    image: string | null;
    isFeatured: boolean;
    featuredSortOrder: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
};

export type AdminOrderListItem = {
    id: number;
    orderNumber: string;
    userId: number | null;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    totalAmount: string;
    currency: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    shippingMethod: ShippingMethod;
    createdAt: Date;
    updatedAt: Date;
};

export type AdminPaymentListItem = {
    id: number;
    orderId: number;
    orderNumber: string;
    provider: string;
    providerPaymentId: string | null;
    amount: string;
    currency: string;
    status: PaymentStatus;
    failureReason: string | null;
    paidAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

export type AdminRefundListItem = {
    id: number;
    paymentId: number;
    orderId: number;
    orderNumber: string;
    providerRefundId: string | null;
    operation: RefundOperation;
    executionMode: "automatic" | "manual";
    amount: string;
    currency: string;
    reason: string | null;
    status: RefundStatus;
    failureReason: string | null;
    createdAt: Date;
    updatedAt: Date;
};

export type AdminShipmentListItem = {
    id: number;
    orderId: number;
    orderNumber: string;
    provider: string;
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
    status: ShipmentStatus;
    isCurrent: boolean;
    lastEventAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

export type AdminAuditLogItem = {
    id: number;
    actorUserId: number | null;
    actorEmail: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    requestId: string | null;
    ipAddress: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: Date;
};

export type AdminUserFilters = {
    search?: string;
    role?: UserRole;
    isActive?: boolean;
    emailVerified?: boolean;
};

export type AdminProductFilters = {
    search?: string;
    category?: string;
    isActive?: boolean;
    stockState?: "all" | "in_stock" | "out_of_stock" | "low_stock";
    lowStockThreshold: number;
};

export type AdminOrderFilters = {
    search?: string;
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    paymentMethod?: PaymentMethod;
    shippingMethod?: ShippingMethod;
};

export type AdminPaymentFilters = {
    orderId?: number;
    status?: PaymentStatus;
    provider?: string;
};

export type AdminRefundFilters = {
    orderId?: number;
    status?: RefundStatus;
    operation?: RefundOperation;
    executionMode?: "automatic" | "manual";
};

export type AdminShipmentFilters = {
    orderId?: number;
    status?: ShipmentStatus;
    carrier?: string;
};

export type AdminAuditFilters = {
    actorUserId?: number;
    action?: string;
    entityType?: string;
    entityId?: string;
};

export type PageResult<T> = {
    items: T[];
    total: number;
};

export type AdminUserMutationResult =
    | "updated"
    | "no_change"
    | "not_found"
    | "last_active_admin"
    | "admin_security_requirements";

export interface IAdminRepository {
    getDashboard(lowStockThreshold: number): Promise<AdminDashboardMetrics>;

    listUsers(
        filters: AdminUserFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminUserListItem>>;

    getUserDetail(userId: number): Promise<AdminUserDetail | null>;

    setUserActiveSafely(
        actorUserId: number,
        targetUserId: number,
        isActive: boolean,
        requestId?: string | null,
        ipAddress?: string | null
    ): Promise<AdminUserMutationResult>;

    setUserRoleSafely(
        actorUserId: number,
        targetUserId: number,
        role: UserRole,
        requestId?: string | null,
        ipAddress?: string | null
    ): Promise<AdminUserMutationResult>;

    revokeUserSessionsWithAudit(
        actorUserId: number,
        targetUserId: number,
        requestId?: string | null,
        ipAddress?: string | null
    ): Promise<number | null>;

    listProducts(
        filters: AdminProductFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminProductListItem>>;

    setProductActiveWithAudit(
        actorUserId: number,
        productId: number,
        isActive: boolean,
        requestId?: string | null,
        ipAddress?: string | null
    ): Promise<"updated" | "no_change" | "not_found">;

    listOrders(
        filters: AdminOrderFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminOrderListItem>>;

    listPayments(
        filters: AdminPaymentFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminPaymentListItem>>;

    listRefunds(
        filters: AdminRefundFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminRefundListItem>>;

    listShipments(
        filters: AdminShipmentFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminShipmentListItem>>;

    listAuditLogs(
        filters: AdminAuditFilters,
        limit: number,
        offset: number
    ): Promise<PageResult<AdminAuditLogItem>>;
}

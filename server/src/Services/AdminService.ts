import bcrypt from "bcryptjs";
import {
    AdminAuditFilters,
    AdminDashboardMetrics,
    AdminOrderFilters,
    AdminPaymentFilters,
    AdminProductFilters,
    AdminRefundFilters,
    AdminShipmentFilters,
    AdminUserDetail,
    AdminUserFilters,
    IAdminRepository,
    PageResult
} from "../Domain/repositories/IAdminRepository";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import { UserRole } from "../Domain/enums/UserRole";
import { HttpError } from "../Middleware/errorMiddleware";
import { MfaService } from "./MfaService";
import { EmailService } from "./EmailService";

export type AdminStepUpInput = {
    password: string;
    code?: string;
    recoveryCode?: string;
};

export type AdminRequestContext = {
    requestId?: string | null;
    ipAddress?: string | null;
};

export type PaginatedAdminResult<T> = {
    items: T[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

export class AdminService {
    public constructor(
        private admin: IAdminRepository,
        private users: IUserRepository,
        private mfa: MfaService,
        private email: EmailService
    ) {}

    public async getDashboard(): Promise<AdminDashboardMetrics> {
        return this.admin.getDashboard(5);
    }

    public async listUsers(
        filters: AdminUserFilters,
        page = 1,
        pageSize = 50
    ) {
        const paging = this.pagination(page, pageSize);
        const normalized: AdminUserFilters = {
            search: this.optionalText(filters.search, 120),
            role: filters.role,
            isActive: filters.isActive,
            emailVerified: filters.emailVerified
        };

        return this.page(
            await this.admin.listUsers(
                normalized,
                paging.limit,
                paging.offset
            ),
            page,
            pageSize
        );
    }

    public async getUser(userId: number): Promise<AdminUserDetail> {
        this.positiveId(userId, "user id");

        const user = await this.admin.getUserDetail(userId);

        if (!user) {
            throw new HttpError(404, "User not found.");
        }

        return user;
    }

    public async setUserActive(
        actorUserId: number,
        targetUserId: number,
        isActive: boolean,
        stepUp: AdminStepUpInput,
        context: AdminRequestContext = {}
    ): Promise<AdminUserDetail> {
        this.positiveId(actorUserId, "admin user id");
        this.positiveId(targetUserId, "user id");

        if (!isActive && actorUserId === targetUserId) {
            throw new HttpError(
                409,
                "An admin cannot deactivate their own account through the admin endpoint."
            );
        }

        await this.verifyStepUp(actorUserId, stepUp);

        const result = await this.admin.setUserActiveSafely(
            actorUserId,
            targetUserId,
            isActive,
            context.requestId ?? null,
            context.ipAddress ?? null
        );

        this.handleUserMutationResult(result);
        const user = await this.getUser(targetUserId);

        if (result === "updated") {
            await this.safeEmail(
                () => this.email.sendAdminAccountStatusNotice(
                    user.email,
                    isActive
                )
            );
        }

        return user;
    }

    public async setUserRole(
        actorUserId: number,
        targetUserId: number,
        role: UserRole,
        stepUp: AdminStepUpInput,
        context: AdminRequestContext = {}
    ): Promise<AdminUserDetail> {
        this.positiveId(actorUserId, "admin user id");
        this.positiveId(targetUserId, "user id");

        if (!Object.values(UserRole).includes(role)) {
            throw new HttpError(400, "Invalid user role.");
        }

        if (
            actorUserId === targetUserId &&
            role !== UserRole.ADMIN
        ) {
            throw new HttpError(
                409,
                "An admin cannot demote their own account through the admin endpoint."
            );
        }

        await this.verifyStepUp(actorUserId, stepUp);

        const result = await this.admin.setUserRoleSafely(
            actorUserId,
            targetUserId,
            role,
            context.requestId ?? null,
            context.ipAddress ?? null
        );

        this.handleUserMutationResult(result);
        const user = await this.getUser(targetUserId);

        if (result === "updated") {
            await this.safeEmail(
                () => this.email.sendAdminRoleChangedNotice(
                    user.email,
                    role
                )
            );
        }

        return user;
    }

    public async revokeUserSessions(
        actorUserId: number,
        targetUserId: number,
        stepUp: AdminStepUpInput,
        context: AdminRequestContext = {}
    ): Promise<number> {
        this.positiveId(actorUserId, "admin user id");
        this.positiveId(targetUserId, "user id");

        if (actorUserId === targetUserId) {
            throw new HttpError(
                409,
                "Use the account session controls to revoke your own sessions."
            );
        }

        await this.verifyStepUp(actorUserId, stepUp);

        const count = await this.admin.revokeUserSessionsWithAudit(
            actorUserId,
            targetUserId,
            context.requestId ?? null,
            context.ipAddress ?? null
        );

        if (count === null) {
            throw new HttpError(404, "User not found.");
        }

        if (count > 0) {
            const user = await this.getUser(targetUserId);
            await this.safeEmail(
                () => this.email.sendAdminSessionsRevokedNotice(
                    user.email
                )
            );
        }

        return count;
    }

    public async listProducts(
        filters: AdminProductFilters,
        page = 1,
        pageSize = 50
    ) {
        const paging = this.pagination(page, pageSize);
        const threshold = Number.isInteger(filters.lowStockThreshold)
            ? filters.lowStockThreshold
            : 5;

        if (threshold < 1 || threshold > 10_000) {
            throw new HttpError(
                400,
                "lowStockThreshold must be between 1 and 10000."
            );
        }

        const normalized: AdminProductFilters = {
            search: this.optionalText(filters.search, 120),
            category: this.optionalText(filters.category, 80),
            isActive: filters.isActive,
            stockState: filters.stockState ?? "all",
            lowStockThreshold: threshold
        };

        return this.page(
            await this.admin.listProducts(
                normalized,
                paging.limit,
                paging.offset
            ),
            page,
            pageSize
        );
    }

    public async setProductActive(
        actorUserId: number,
        productId: number,
        isActive: boolean,
        context: AdminRequestContext = {}
    ): Promise<void> {
        this.positiveId(actorUserId, "admin user id");
        this.positiveId(productId, "product id");

        const result = await this.admin.setProductActiveWithAudit(
            actorUserId,
            productId,
            isActive,
            context.requestId ?? null,
            context.ipAddress ?? null
        );

        if (result === "not_found") {
            throw new HttpError(404, "Product not found.");
        }
    }

    public async listOrders(
        filters: AdminOrderFilters,
        page = 1,
        pageSize = 50
    ) {
        const paging = this.pagination(page, pageSize);
        const normalized: AdminOrderFilters = {
            ...filters,
            search: this.optionalText(filters.search, 160)
        };

        return this.page(
            await this.admin.listOrders(
                normalized,
                paging.limit,
                paging.offset
            ),
            page,
            pageSize
        );
    }

    public async listPayments(
        filters: AdminPaymentFilters,
        page = 1,
        pageSize = 50
    ) {
        const paging = this.pagination(page, pageSize);
        const normalized: AdminPaymentFilters = {
            ...filters,
            provider: this.optionalText(filters.provider, 50)
        };

        return this.page(
            await this.admin.listPayments(
                normalized,
                paging.limit,
                paging.offset
            ),
            page,
            pageSize
        );
    }

    public async listRefunds(
        filters: AdminRefundFilters,
        page = 1,
        pageSize = 50
    ) {
        const paging = this.pagination(page, pageSize);

        return this.page(
            await this.admin.listRefunds(
                filters,
                paging.limit,
                paging.offset
            ),
            page,
            pageSize
        );
    }

    public async listShipments(
        filters: AdminShipmentFilters,
        page = 1,
        pageSize = 50
    ) {
        const paging = this.pagination(page, pageSize);
        const normalized: AdminShipmentFilters = {
            ...filters,
            carrier: this.optionalText(filters.carrier, 80)
        };

        return this.page(
            await this.admin.listShipments(
                normalized,
                paging.limit,
                paging.offset
            ),
            page,
            pageSize
        );
    }

    public async listAuditLogs(
        filters: AdminAuditFilters,
        page = 1,
        pageSize = 50
    ) {
        const paging = this.pagination(page, pageSize);
        const normalized: AdminAuditFilters = {
            ...filters,
            action: this.optionalText(filters.action, 120),
            entityType: this.optionalText(filters.entityType, 80),
            entityId: this.optionalText(filters.entityId, 120)
        };

        return this.page(
            await this.admin.listAuditLogs(
                normalized,
                paging.limit,
                paging.offset
            ),
            page,
            pageSize
        );
    }

    public async verifyStepUp(
        actorUserId: number,
        input: AdminStepUpInput
    ): Promise<void> {
        const actor = await this.users.findById(actorUserId);

        if (
            !actor ||
            !actor.isActive ||
            actor.role !== UserRole.ADMIN ||
            !actor.emailVerifiedAt ||
            !actor.mfaEnabled
        ) {
            throw new HttpError(
                403,
                "Current account is not eligible for admin actions."
            );
        }

        const password = input.password ?? "";

        if (
            password.length < 1 ||
            password.length > 128 ||
            !await bcrypt.compare(password, actor.passwordHash)
        ) {
            throw new HttpError(
                401,
                "Admin re-authentication failed."
            );
        }

        await this.mfa.verifyLogin(
            actor,
            input.code,
            input.recoveryCode
        );
    }

    private handleUserMutationResult(
        result:
            | "updated"
            | "no_change"
            | "not_found"
            | "last_active_admin"
            | "admin_security_requirements"
    ): void {
        if (result === "not_found") {
            throw new HttpError(404, "User not found.");
        }

        if (result === "last_active_admin") {
            throw new HttpError(
                409,
                "The last active administrator cannot be deactivated or demoted."
            );
        }

        if (result === "admin_security_requirements") {
            throw new HttpError(
                409,
                "Administrator accounts must be active, email-verified and have MFA enabled."
            );
        }
    }

    private pagination(
        page: number,
        pageSize: number
    ): { limit: number; offset: number } {
        if (!Number.isInteger(page) || page < 1 || page > 1_000_000) {
            throw new HttpError(400, "Invalid page.");
        }

        if (
            !Number.isInteger(pageSize) ||
            pageSize < 1 ||
            pageSize > 100
        ) {
            throw new HttpError(
                400,
                "pageSize must be between 1 and 100."
            );
        }

        return {
            limit: pageSize,
            offset: (page - 1) * pageSize
        };
    }

    private page<T>(
        result: PageResult<T>,
        page: number,
        pageSize: number
    ): PaginatedAdminResult<T> {
        return {
            items: result.items,
            page,
            pageSize,
            total: result.total,
            totalPages: Math.max(
                1,
                Math.ceil(result.total / pageSize)
            )
        };
    }

    private positiveId(value: number, label: string): void {
        if (!Number.isSafeInteger(value) || value <= 0) {
            throw new HttpError(400, `Invalid ${label}.`);
        }
    }

    private async safeEmail(
        action: () => Promise<void>
    ): Promise<void> {
        try {
            await action();
        } catch (error) {
            console.error(
                "Failed to queue admin security email",
                error
            );
        }
    }

    private optionalText(
        value: string | undefined,
        maxLength: number
    ): string | undefined {
        const normalized = value?.trim();

        if (!normalized) {
            return undefined;
        }

        if (normalized.length > maxLength) {
            throw new HttpError(400, "Filter value is too long.");
        }

        return normalized;
    }
}

import bcrypt from "bcryptjs";
import { AccountTokenType } from "../Domain/enums/AccountTokenType";
import { UserRole } from "../Domain/enums/UserRole";
import { PublicUser, User } from "../Domain/models/User";
import { IAccountTokenRepository } from "../Domain/repositories/IAccountTokenRepository";
import {
    AuthSession,
    IAuthSessionRepository
} from "../Domain/repositories/IAuthSessionRepository";
import { IAuditRepository } from "../Domain/repositories/IAuditRepository";
import { IEmailChangeRepository } from "../Domain/repositories/IEmailChangeRepository";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import { HttpError } from "../Middleware/errorMiddleware";
import { randomToken, sha256 } from "../utils/security";
import { EmailService } from "./EmailService";
import { MfaService, MfaSetup } from "./MfaService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AccountAuditContext = {
    requestId?: string | null;
    ipAddress?: string | null;
};

export type AccountSessionView = {
    sessionId: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: Date;
    lastUsedAt: Date;
    expiresAt: Date;
    current: boolean;
};

export class AccountService {
    public constructor(
        private users: IUserRepository,
        private sessions: IAuthSessionRepository,
        private tokens: IAccountTokenRepository,
        private email: EmailService,
        private mfa: MfaService,
        private emailChanges: IEmailChangeRepository,
        private audit: IAuditRepository
    ) {}

    public async sendVerification(
        userId: number
    ): Promise<void> {
        const user = await this.requireUser(userId);

        if (user.emailVerifiedAt) {
            return;
        }

        await this.issueVerification(user);
    }

    public async requestVerification(
        email: string
    ): Promise<void> {
        const normalized = email?.trim().toLowerCase();

        if (!normalized || !EMAIL_PATTERN.test(normalized)) {
            return;
        }

        const user = await this.users.findByEmail(normalized);

        if (!user?.isActive || user.emailVerifiedAt) {
            return;
        }

        await this.issueVerification(user);
    }

    public async verifyEmail(
        rawToken: string
    ): Promise<void> {
        const token = rawToken?.trim();

        if (!token || token.length > 500) {
            throw new HttpError(
                400,
                "Verification token is invalid or expired."
            );
        }

        const record = await this.tokens.consume(
            sha256(token),
            AccountTokenType.EMAIL_VERIFICATION
        );

        if (!record) {
            throw new HttpError(
                400,
                "Verification token is invalid or expired."
            );
        }

        const updated = await this.users.markEmailVerified(
            record.userId
        );

        if (!updated) {
            throw new HttpError(
                400,
                "Verification token is invalid or expired."
            );
        }
    }

    public async requestPasswordReset(
        email: string
    ): Promise<void> {
        const normalized = email?.trim().toLowerCase();

        if (!normalized || !EMAIL_PATTERN.test(normalized)) {
            return;
        }

        const user = await this.users.findByEmail(normalized);

        if (!user?.isActive) {
            return;
        }

        await this.tokens.revokeActiveForUser(
            user.id,
            AccountTokenType.PASSWORD_RESET
        );

        const raw = randomToken(32);

        await this.tokens.create(
            user.id,
            sha256(raw),
            AccountTokenType.PASSWORD_RESET,
            new Date(Date.now() + 60 * 60 * 1000)
        );

        await this.email.sendPasswordReset(
            user.email,
            raw
        );
    }

    public async resetPassword(
        rawToken: string,
        password: string
    ): Promise<void> {
        const token = rawToken?.trim();

        if (!token || token.length > 500) {
            throw new HttpError(
                400,
                "Password reset token is invalid or expired."
            );
        }

        this.validatePassword(password);

        const record = await this.tokens.consume(
            sha256(token),
            AccountTokenType.PASSWORD_RESET
        );

        if (!record) {
            throw new HttpError(
                400,
                "Password reset token is invalid or expired."
            );
        }

        const updated = await this.users.updatePassword(
            record.userId,
            await bcrypt.hash(password, 12)
        );

        if (!updated) {
            throw new HttpError(
                400,
                "Password reset token is invalid or expired."
            );
        }

        await this.sessions.revokeAllByUserId(
            record.userId,
            "password_reset"
        );
    }

    public async beginMfa(
        userId: number,
        currentPassword: string
    ): Promise<MfaSetup> {
        const user = await this.requireUser(userId);

        await this.requirePassword(
            user,
            currentPassword
        );

        return this.mfa.begin(user);
    }

    public async confirmMfa(
        userId: number,
        code: string
    ): Promise<string[]> {
        const recoveryCodes = await this.mfa.confirm(
            userId,
            code
        );

        await this.sessions.revokeAllByUserId(
            userId,
            "mfa_enabled"
        );

        return recoveryCodes;
    }

    public async regenerateMfaRecoveryCodes(
        userId: number,
        currentPassword: string,
        code?: string,
        recoveryCode?: string
    ): Promise<string[]> {
        const user = await this.requireUser(userId);

        await this.requirePassword(
            user,
            currentPassword
        );

        return this.mfa.regenerateRecoveryCodes(
            user,
            code,
            recoveryCode
        );
    }

    public async disableMfa(
        userId: number,
        currentPassword: string,
        code?: string,
        recoveryCode?: string
    ): Promise<void> {
        const user = await this.requireUser(userId);

        if (user.role === UserRole.ADMIN) {
            throw new HttpError(
                403,
                "Admin accounts must keep MFA enabled."
            );
        }

        await this.requirePassword(
            user,
            currentPassword
        );

        await this.mfa.disable(
            user,
            code,
            recoveryCode
        );

        await this.sessions.revokeAllByUserId(
            userId,
            "mfa_disabled"
        );
    }

    public async getProfile(
        userId: number
    ): Promise<PublicUser> {
        return this.toPublic(
            await this.requireUser(userId)
        );
    }

    public async updateProfile(
        userId: number,
        input: {
            name?: string;
            lastname?: string;
            username?: string;
            avatarUrl?: string | null;
        },
        context: AccountAuditContext = {}
    ): Promise<PublicUser> {
        const current = await this.requireUser(userId);
        const name = input.name === undefined
            ? current.name
            : input.name.trim();
        const lastname = input.lastname === undefined
            ? current.lastname
            : input.lastname.trim();
        const username = input.username === undefined
            ? current.username
            : input.username.trim();
        const avatarUrl = input.avatarUrl === undefined
            ? current.avatarUrl
            : input.avatarUrl?.trim() || null;

        if (
            !name ||
            !lastname ||
            !username ||
            name.length > 60 ||
            lastname.length > 60 ||
            username.length < 3 ||
            username.length > 40
        ) {
            throw new HttpError(
                400,
                "Invalid profile data."
            );
        }

        if (avatarUrl) {
            this.validateHttpUrl(avatarUrl);
        }

        if (
            username !== current.username &&
            await this.users.existsByUsernameExcludingUser(
                username,
                userId
            )
        ) {
            throw new HttpError(
                409,
                "Username is already taken."
            );
        }

        try {
            const updated = await this.users.updateProfile(
                userId,
                {
                    name,
                    lastname,
                    username,
                    avatarUrl
                }
            );

            if (!updated) {
                throw new HttpError(
                    404,
                    "User not found."
                );
            }
        } catch (error) {
            if (this.isDuplicateEntry(error)) {
                throw new HttpError(
                    409,
                    "Username is already taken."
                );
            }

            throw error;
        }

        await this.safeAudit(
            userId,
            "account.profile_updated",
            context,
            null
        );

        return this.toPublic(
            await this.requireUser(userId)
        );
    }

    public async requestEmailChange(
        userId: number,
        input: {
            newEmail: string;
            password: string;
            code?: string;
            recoveryCode?: string;
        },
        context: AccountAuditContext = {}
    ): Promise<void> {
        const user = await this.requireUser(userId);
        const newEmail = input.newEmail?.trim().toLowerCase();

        if (
            !newEmail ||
            newEmail.length > 120 ||
            !EMAIL_PATTERN.test(newEmail)
        ) {
            throw new HttpError(
                400,
                "Invalid email address."
            );
        }

        if (newEmail === user.email.toLowerCase()) {
            throw new HttpError(
                400,
                "New email must be different from the current email."
            );
        }

        await this.requirePassword(
            user,
            input.password
        );

        await this.mfa.verifyLogin(
            user,
            input.code,
            input.recoveryCode
        );

        if (
            await this.users.existsByEmailExcludingUser(
                newEmail,
                userId
            )
        ) {
            throw new HttpError(
                409,
                "Email address is already in use."
            );
        }

        const raw = randomToken(32);

        await this.emailChanges.create(
            userId,
            sha256(raw),
            newEmail,
            new Date(Date.now() + 60 * 60 * 1000)
        );

        await this.email.sendEmailChangeConfirmation(
            newEmail,
            raw
        );

        await this.safeAudit(
            userId,
            "account.email_change_requested",
            context,
            { newEmail }
        );
    }

    public async confirmEmailChange(
        rawToken: string,
        context: AccountAuditContext = {}
    ): Promise<void> {
        const token = rawToken?.trim();

        if (!token || token.length > 500) {
            throw new HttpError(
                400,
                "Email change token is invalid or expired."
            );
        }

        let changed;

        try {
            changed = await this.emailChanges.confirm(
                sha256(token)
            );
        } catch (error) {
            if (this.isDuplicateEntry(error)) {
                throw new HttpError(
                    409,
                    "Email address is already in use."
                );
            }

            throw error;
        }

        if (!changed) {
            throw new HttpError(
                400,
                "Email change token is invalid or expired."
            );
        }

        await Promise.all([
            this.sessions.revokeAllByUserId(
                changed.userId,
                "email_changed"
            ),
            this.tokens.revokeActiveForUser(
                changed.userId,
                AccountTokenType.PASSWORD_RESET
            ),
            this.tokens.revokeActiveForUser(
                changed.userId,
                AccountTokenType.EMAIL_VERIFICATION
            )
        ]);

        try {
            await this.email.sendEmailChangedNotice(
                changed.oldEmail,
                changed.newEmail
            );
        } catch (error) {
            console.error(
                "Email change security notice enqueue failed",
                error
            );
        }

        await this.safeAudit(
            changed.userId,
            "account.email_changed",
            context,
            {
                oldEmail: changed.oldEmail,
                newEmail: changed.newEmail
            }
        );
    }

    public async changePassword(
        userId: number,
        currentPassword: string,
        newPassword: string,
        code?: string,
        recoveryCode?: string,
        context: AccountAuditContext = {}
    ): Promise<void> {
        this.validatePassword(newPassword);

        const user = await this.requireUser(userId);

        await this.requirePassword(
            user,
            currentPassword
        );

        await this.mfa.verifyLogin(
            user,
            code,
            recoveryCode
        );

        if (
            await bcrypt.compare(
                newPassword,
                user.passwordHash
            )
        ) {
            throw new HttpError(
                400,
                "New password must be different from the current password."
            );
        }

        const updated = await this.users.updatePassword(
            userId,
            await bcrypt.hash(newPassword, 12)
        );

        if (!updated) {
            throw new HttpError(
                404,
                "User not found."
            );
        }

        await Promise.all([
            this.sessions.revokeAllByUserId(
                userId,
                "password_changed"
            ),
            this.tokens.revokeActiveForUser(
                userId,
                AccountTokenType.PASSWORD_RESET
            )
        ]);

        try {
            await this.email.sendPasswordChangedNotice(
                user.email
            );
        } catch (error) {
            console.error(
                "Password changed notice enqueue failed",
                error
            );
        }

        await this.safeAudit(
            userId,
            "account.password_changed",
            context,
            null
        );
    }

    public async listSessions(
        userId: number,
        currentSessionId: string
    ): Promise<AccountSessionView[]> {
        await this.requireUser(userId);

        const sessions = await this.sessions.listActiveByUserId(
            userId
        );

        return sessions.map(
            (session) => this.toSessionView(
                session,
                currentSessionId
            )
        );
    }

    public async revokeSession(
        userId: number,
        sessionId: string,
        context: AccountAuditContext = {}
    ): Promise<void> {
        const revoked = await this.sessions.revokeByIdForUser(
            userId,
            sessionId,
            "user_revoked"
        );

        if (!revoked) {
            throw new HttpError(
                404,
                "Active session not found."
            );
        }

        await this.safeAudit(
            userId,
            "account.session_revoked",
            context,
            { sessionId }
        );
    }

    public async logoutAll(
        userId: number,
        context: AccountAuditContext = {}
    ): Promise<void> {
        await this.requireUser(userId);

        await this.sessions.revokeAllByUserId(
            userId,
            "logout_all"
        );

        await this.safeAudit(
            userId,
            "account.sessions_revoked_all",
            context,
            null
        );
    }

    public async deactivate(
        userId: number,
        password: string,
        code?: string,
        recoveryCode?: string,
        context: AccountAuditContext = {}
    ): Promise<void> {
        const user = await this.requireUser(userId);

        if (user.role === UserRole.ADMIN) {
            throw new HttpError(
                403,
                "Admin accounts cannot be deactivated through self-service."
            );
        }

        await this.requirePassword(
            user,
            password
        );

        await this.mfa.verifyLogin(
            user,
            code,
            recoveryCode
        );

        const deactivated = await this.users.deactivate(userId);

        if (!deactivated) {
            throw new HttpError(
                404,
                "User not found."
            );
        }

        await this.sessions.revokeAllByUserId(
            userId,
            "account_deactivated"
        );

        try {
            await this.email.sendAccountDeactivatedNotice(
                user.email
            );
        } catch (error) {
            console.error(
                "Account deactivation notice enqueue failed",
                error
            );
        }

        await this.safeAudit(
            userId,
            "account.deactivated",
            context,
            null
        );
    }

    private async issueVerification(
        user: User
    ): Promise<void> {
        await this.tokens.revokeActiveForUser(
            user.id,
            AccountTokenType.EMAIL_VERIFICATION
        );

        const raw = randomToken(32);

        await this.tokens.create(
            user.id,
            sha256(raw),
            AccountTokenType.EMAIL_VERIFICATION,
            new Date(Date.now() + 24 * 60 * 60 * 1000)
        );

        await this.email.sendVerification(
            user.email,
            raw
        );
    }

    private async requireUser(
        id: number
    ): Promise<User> {
        const user = await this.users.findById(id);

        if (!user?.isActive) {
            throw new HttpError(
                404,
                "User not found."
            );
        }

        return user;
    }

    private async requirePassword(
        user: User,
        password: string
    ): Promise<void> {
        if (
            !password ||
            Buffer.byteLength(password, "utf8") > 72 ||
            !await bcrypt.compare(
                password,
                user.passwordHash
            )
        ) {
            throw new HttpError(
                401,
                "Password is incorrect."
            );
        }
    }

    private validatePassword(
        password: string
    ): void {
        if (
            !password ||
            password.length < 12 ||
            password.length > 128 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            throw new HttpError(
                400,
                "Password must contain at least 12 characters and at most 72 UTF-8 bytes."
            );
        }
    }

    private validateHttpUrl(
        value: string
    ): void {
        try {
            const url = new URL(value);

            if (
                url.protocol !== "http:" &&
                url.protocol !== "https:"
            ) {
                throw new Error("unsupported protocol");
            }
        } catch {
            throw new HttpError(
                400,
                "Avatar URL must be a valid HTTP(S) URL."
            );
        }
    }

    private toSessionView(
        session: AuthSession,
        currentSessionId: string
    ): AccountSessionView {
        return {
            sessionId: session.sessionId,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
            createdAt: session.createdAt,
            lastUsedAt: session.lastUsedAt,
            expiresAt: session.expiresAt,
            current: session.sessionId === currentSessionId
        };
    }

    private async safeAudit(
        actorUserId: number,
        action: string,
        context: AccountAuditContext,
        metadata: Record<string, unknown> | null
    ): Promise<void> {
        try {
            await this.audit.create({
                actorUserId,
                action,
                entityType: "user",
                entityId: String(actorUserId),
                requestId: context.requestId ?? null,
                ipAddress: context.ipAddress ?? null,
                metadata
            });
        } catch (error) {
            console.error(
                `Audit write failed for ${action}`,
                error
            );
        }
    }

    private isDuplicateEntry(
        error: unknown
    ): boolean {
        return (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            (error as { code?: unknown }).code === "ER_DUP_ENTRY"
        );
    }

    private toPublic(
        user: User
    ): PublicUser {
        return {
            id: user.id,
            name: user.name,
            lastname: user.lastname,
            username: user.username,
            email: user.email,
            avatarUrl: user.avatarUrl,
            role: user.role,
            emailVerifiedAt: user.emailVerifiedAt,
            mfaEnabled: user.mfaEnabled
        };
    }
}

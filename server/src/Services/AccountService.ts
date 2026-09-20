import bcrypt from "bcryptjs";
import { AccountTokenType } from "../Domain/enums/AccountTokenType";
import { UserRole } from "../Domain/enums/UserRole";
import { PublicUser, User } from "../Domain/models/User";
import { IAccountTokenRepository } from "../Domain/repositories/IAccountTokenRepository";
import { IAuthSessionRepository } from "../Domain/repositories/IAuthSessionRepository";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import { HttpError } from "../Middleware/errorMiddleware";
import { randomToken, sha256 } from "../utils/security";
import { EmailService } from "./EmailService";
import { MfaService, MfaSetup } from "./MfaService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AccountService {
    public constructor(
        private users: IUserRepository,
        private sessions: IAuthSessionRepository,
        private tokens: IAccountTokenRepository,
        private email: EmailService,
        private mfa: MfaService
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

        // Always return silently for invalid/missing accounts so this endpoint
        // cannot be used to enumerate registered email addresses.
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

        // Same response for every email to prevent account enumeration.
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

        // Password reset invalidates every existing refresh session.
        await this.sessions.revokeAllByUserId(
            record.userId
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

        // Force a fresh login so the new JWT proves MFA is enabled.
        await this.sessions.revokeAllByUserId(userId);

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

        await this.sessions.revokeAllByUserId(userId);
    }

    // Account-management methods below are already used by the service layer
    // and will be exposed through dedicated routes in step 10/12.
    public async updateProfile(
        userId: number,
        input: {
            name: string;
            lastname: string;
            username: string;
            avatarUrl?: string | null;
        }
    ): Promise<PublicUser> {
        const name = input.name?.trim();
        const lastname = input.lastname?.trim();
        const username = input.username?.trim();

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

        const updated = await this.users.updateProfile(
            userId,
            {
                name,
                lastname,
                username,
                avatarUrl: input.avatarUrl?.trim() || null
            }
        );

        if (!updated) {
            throw new HttpError(
                404,
                "User not found."
            );
        }

        return this.toPublic(
            await this.requireUser(userId)
        );
    }

    public async changePassword(
        userId: number,
        currentPassword: string,
        newPassword: string
    ): Promise<void> {
        this.validatePassword(newPassword);

        const user = await this.requireUser(userId);

        await this.requirePassword(
            user,
            currentPassword
        );

        if (await bcrypt.compare(newPassword, user.passwordHash)) {
            throw new HttpError(
                400,
                "New password must be different from the current password."
            );
        }

        await this.users.updatePassword(
            userId,
            await bcrypt.hash(newPassword, 12)
        );

        await this.sessions.revokeAllByUserId(userId);
    }

    public async logoutAll(
        userId: number
    ): Promise<void> {
        await this.sessions.revokeAllByUserId(userId);
    }

    public async deactivate(
        userId: number,
        password: string
    ): Promise<void> {
        const user = await this.requireUser(userId);

        await this.requirePassword(
            user,
            password
        );

        await this.users.deactivate(userId);
        await this.sessions.revokeAllByUserId(userId);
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
            !await bcrypt.compare(password, user.passwordHash)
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
            password.length > 128
        ) {
            throw new HttpError(
                400,
                "Password must contain 12 to 128 characters."
            );
        }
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

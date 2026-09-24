import { createHash, randomBytes, randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { User, PublicUser } from "../Domain/models/User";
import { UserRole } from "../Domain/enums/UserRole";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import {
    IAuthSessionRepository,
    SessionClientContext
} from "../Domain/repositories/IAuthSessionRepository";
import { HttpError } from "../Middleware/errorMiddleware";
import { env } from "../config/env";
import { MfaService } from "./MfaService";
import { AccountService } from "./AccountService";

export type RegisterInput = {
    name: string;
    lastname: string;
    username: string;
    email: string;
    password: string;
    avatarUrl?: string | null;
};

export type LoginInput = {
    email: string;
    password: string;
    mfaCode?: string;
    recoveryCode?: string;
    emailCode?: string;
};

export type AuthResponse = {
    user: PublicUser;
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class UserService {
    public constructor(
        private users: IUserRepository,
        private sessions: IAuthSessionRepository,
        private mfa: MfaService,
        private account: AccountService
    ) {}

    public async register(
        input: RegisterInput
    ): Promise<PublicUser> {
        const name = input.name?.trim();
        const lastname = input.lastname?.trim();
        const username = input.username?.trim();
        const email = input.email?.trim().toLowerCase();
        const password = input.password;

        if (
            !name ||
            !lastname ||
            !username ||
            !email ||
            !password
        ) {
            throw new HttpError(
                400,
                "All registration fields are required."
            );
        }

        if (
            name.length > 60 ||
            lastname.length > 60 ||
            username.length < 3 ||
            username.length > 40 ||
            !EMAIL_PATTERN.test(email) ||
            email.length > 120 ||
            password.length < 12 ||
            password.length > 128
        ) {
            throw new HttpError(
                400,
                "Invalid registration data."
            );
        }

        if (
            await this.users.existsByEmailOrUsername(
                email,
                username
            )
        ) {
            throw new HttpError(
                409,
                "Email or username is already taken."
            );
        }

        const user = await this.users.create({
            name,
            lastname,
            username,
            email,
            avatarUrl: input.avatarUrl?.trim() || null,
            passwordHash: await bcrypt.hash(password, 12),
            role: UserRole.USER
        });

        try {
            await this.account.sendVerification(user.id);
        } catch (error) {
            console.error(
                "Verification email enqueue failed",
                error
            );
        }

        return this.toPublic(user);
    }

    public async login(
        input: LoginInput,
        context: SessionClientContext = {}
    ): Promise<AuthResponse> {
        const email = input.email?.trim().toLowerCase();
        const password = input.password ?? "";

        if (!email || !password) {
            throw new HttpError(
                401,
                "Invalid email or password."
            );
        }

        const user = await this.users.findByEmail(email);

        if (
            !user?.isActive ||
            !await bcrypt.compare(password, user.passwordHash)
        ) {
            throw new HttpError(
                401,
                "Invalid email or password."
            );
        }

        if (!user.emailVerifiedAt) {
            throw new HttpError(
                403,
                "Email verification is required before login."
            );
        }

        const hasSecondFactor = Boolean(
            input.mfaCode?.trim() ||
            input.recoveryCode?.trim() ||
            input.emailCode?.trim()
        );

        if (
            user.role === UserRole.ADMIN &&
            user.mfaEnabled &&
            !hasSecondFactor
        ) {
            const emailCodeSent =
                await this.mfa.issueAdminEmailLoginCode(
                    user
                );

            if (emailCodeSent) {
                throw new HttpError(
                    401,
                    "ADMIN_EMAIL_CODE_REQUIRED"
                );
            }
        }

        await this.mfa.verifyLogin(
            user,
            input.mfaCode,
            input.recoveryCode,
            input.emailCode
        );

        return this.createAuthResponse(
            user,
            context
        );
    }

    public async refresh(
        raw: string,
        context: SessionClientContext = {}
    ): Promise<AuthResponse> {
        const oldHash = this.hash(raw);
        const token = randomBytes(48).toString("base64url");
        const expires = this.refreshExpiry();

        const rotation = await this.sessions.rotateAtomic(
            oldHash,
            this.hash(token),
            expires,
            context
        );

        if (rotation.status === "replay") {
            throw new HttpError(
                401,
                "Refresh token replay detected. The session has been revoked."
            );
        }

        if (rotation.status !== "rotated") {
            throw new HttpError(
                401,
                "Refresh session is invalid or expired."
            );
        }

        const session = rotation.session;
        const user = await this.users.findById(session.userId);

        if (!user?.isActive || !user.emailVerifiedAt || user.authVersion !== session.authVersion) {
            await this.sessions.revokeByIdForUser(
                session.userId,
                session.sessionId,
                "account_unavailable"
            );

            throw new HttpError(
                401,
                "User account is not available."
            );
        }

        return {
            user: this.toPublic(user),
            accessToken: this.sign(user, session.sessionId),
            refreshToken: token,
            refreshExpiresAt: expires
        };
    }

    public async logout(
        raw: string | null
    ): Promise<void> {
        if (raw) {
            await this.sessions.revokeByRefreshTokenHash(
                this.hash(raw),
                "logout"
            );
        }
    }

    public async getMe(
        id: number
    ): Promise<PublicUser> {
        const user = await this.users.findById(id);

        if (!user?.isActive) {
            throw new HttpError(
                404,
                "User not found."
            );
        }

        return this.toPublic(user);
    }

    private async createAuthResponse(
        user: User,
        context: SessionClientContext
    ): Promise<AuthResponse> {
        const refreshToken = randomBytes(48)
            .toString("base64url");

        const refreshExpiresAt = this.refreshExpiry();
        const sessionId = randomUUID();
        const now = new Date();

        await this.sessions.create({
            sessionId,
            userId: user.id,
            authVersion: user.authVersion,
            refreshTokenHash: this.hash(refreshToken),
            ipAddress: context.ipAddress ?? null,
            userAgent: context.userAgent ?? null,
            expiresAt: refreshExpiresAt,
            revokedAt: null,
            revokedReason: null,
            createdAt: now,
            lastUsedAt: now
        });

        return {
            user: this.toPublic(user),
            accessToken: this.sign(user, sessionId),
            refreshToken,
            refreshExpiresAt
        };
    }

    private sign(
        user: User,
        sessionId: string
    ): string {
        const options: SignOptions = {
            expiresIn: "15m",
            issuer: "anglingmaster-api",
            audience: "anglingmaster-web"
        };

        return jwt.sign(
            {
                userId: user.id,
                role: user.role,
                mfaEnabled: user.mfaEnabled,
                sessionId
            },
            env.JWT_SECRET,
            options
        );
    }

    private hash(value: string): string {
        return createHash("sha256")
            .update(value)
            .digest("hex");
    }

    private refreshExpiry(): Date {
        const date = new Date();
        date.setDate(date.getDate() + 30);
        return date;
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

import { createHash, randomBytes, randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { User, PublicUser } from "../Domain/models/User";
import { UserRole } from "../Domain/enums/UserRole";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import { IAuthSessionRepository } from "../Domain/repositories/IAuthSessionRepository";
import { HttpError } from "../Middleware/errorMiddleware";
import { env } from "../config/env";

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
};

export type AuthResponse = {
    user: PublicUser;
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REFRESH_DAYS = 30;

export class UserService {
    public constructor(
        private userRepository: IUserRepository,
        private authSessionRepository: IAuthSessionRepository
    ) {}

    public async register(input: RegisterInput): Promise<AuthResponse> {
        const name = input.name?.trim();
        const lastname = input.lastname?.trim();
        const username = input.username?.trim();
        const email = input.email?.trim().toLowerCase();
        const password = input.password;

        if (!name || !lastname || !username || !email || !password) {
            throw new HttpError(400, "All registration fields are required.");
        }

        if (name.length > 60 || lastname.length > 60) {
            throw new HttpError(400, "Name is too long.");
        }

        if (username.length < 3 || username.length > 40) {
            throw new HttpError(400, "Username must contain 3 to 40 characters.");
        }

        if (!EMAIL_PATTERN.test(email) || email.length > 120) {
            throw new HttpError(400, "Invalid email address.");
        }

        if (password.length < 12 || password.length > 128) {
            throw new HttpError(400, "Password must contain 12 to 128 characters.");
        }

        const alreadyExists = await this.userRepository.existsByEmailOrUsername(
            email,
            username
        );

        if (alreadyExists) {
            throw new HttpError(409, "Email or username is already taken.");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const user = await this.userRepository.create({
            name,
            lastname,
            username,
            email,
            avatarUrl: input.avatarUrl?.trim() || null,
            passwordHash,
            role: UserRole.USER
        });

        return this.createAuthResponse(user);
    }

    public async login(input: LoginInput): Promise<AuthResponse> {
        const email = input.email?.trim().toLowerCase();
        const password = input.password;

        if (!email || !password) {
            throw new HttpError(400, "Email and password are required.");
        }

        const user = await this.userRepository.findByEmail(email);

        if (!user || !user.isActive) {
            throw new HttpError(401, "Invalid email or password.");
        }

        const passwordMatches = await bcrypt.compare(password, user.passwordHash);

        if (!passwordMatches) {
            throw new HttpError(401, "Invalid email or password.");
        }

        return this.createAuthResponse(user);
    }

    public async refresh(rawRefreshToken: string): Promise<AuthResponse> {
        if (!rawRefreshToken) {
            throw new HttpError(401, "Refresh token is required.");
        }

        const oldHash = this.hashRefreshToken(rawRefreshToken);
        const session = await this.authSessionRepository.findByRefreshTokenHash(oldHash);

        if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
            throw new HttpError(401, "Refresh session is invalid or expired.");
        }

        const user = await this.userRepository.findById(session.userId);

        if (!user || !user.isActive) {
            throw new HttpError(401, "User account is not available.");
        }

        const newRefreshToken = this.generateRefreshToken();
        const newHash = this.hashRefreshToken(newRefreshToken);
        const newExpiresAt = this.refreshExpiry();

        const rotated = await this.authSessionRepository.rotate(
            session.sessionId,
            newHash,
            newExpiresAt
        );

        if (!rotated) {
            throw new HttpError(401, "Refresh session is invalid or expired.");
        }

        return {
            user: this.toPublicUser(user),
            accessToken: this.signAccessToken(user),
            refreshToken: newRefreshToken,
            refreshExpiresAt: newExpiresAt
        };
    }

    public async logout(rawRefreshToken: string | null): Promise<void> {
        if (!rawRefreshToken) {
            return;
        }

        await this.authSessionRepository.revokeByRefreshTokenHash(
            this.hashRefreshToken(rawRefreshToken)
        );
    }

    public async getMe(userId: number): Promise<PublicUser> {
        const user = await this.userRepository.findById(userId);

        if (!user || !user.isActive) {
            throw new HttpError(404, "User not found.");
        }

        return this.toPublicUser(user);
    }

    private async createAuthResponse(user: User): Promise<AuthResponse> {
        const refreshToken = this.generateRefreshToken();
        const refreshExpiresAt = this.refreshExpiry();

        await this.authSessionRepository.create({
            sessionId: randomUUID(),
            userId: user.id,
            refreshTokenHash: this.hashRefreshToken(refreshToken),
            expiresAt: refreshExpiresAt,
            revokedAt: null
        });

        return {
            user: this.toPublicUser(user),
            accessToken: this.signAccessToken(user),
            refreshToken,
            refreshExpiresAt
        };
    }

    private signAccessToken(user: User): string {
        const options: SignOptions = {
            expiresIn: "15m",
            issuer: "anglingmaster-api",
            audience: "anglingmaster-web"
        };

        return jwt.sign(
            {
                userId: user.id,
                role: user.role
            },
            env.JWT_SECRET,
            options
        );
    }

    private generateRefreshToken(): string {
        return randomBytes(48).toString("base64url");
    }

    private hashRefreshToken(token: string): string {
        return createHash("sha256").update(token).digest("hex");
    }

    private refreshExpiry(): Date {
        const value = new Date();
        value.setDate(value.getDate() + REFRESH_DAYS);
        return value;
    }

    private toPublicUser(user: User): PublicUser {
        return {
            id: user.id,
            name: user.name,
            lastname: user.lastname,
            username: user.username,
            email: user.email,
            avatarUrl: user.avatarUrl,
            role: user.role,
            emailVerifiedAt: user.emailVerifiedAt
        };
    }
}

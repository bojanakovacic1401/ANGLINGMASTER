import { randomBytes, randomInt } from "crypto";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import { IAdminEmailLoginCodeRepository } from "../Domain/repositories/IAdminEmailLoginCodeRepository";
import { User } from "../Domain/models/User";
import { HttpError } from "../Middleware/errorMiddleware";
import { UserRole } from "../Domain/enums/UserRole";
import { env } from "../config/env";
import { EmailService } from "./EmailService";
import {
    createOtpAuthUrl,
    generateTotpSecret,
    verifyTotp
} from "../utils/totp";
import {
    decryptSecret,
    encryptSecret,
    sha256
} from "../utils/security";

export type MfaSetup = {
    secret: string;
    otpauthUrl: string;
};

export class MfaService {
    public constructor(
        private users: IUserRepository,
        private adminEmailCodes: IAdminEmailLoginCodeRepository,
        private email: EmailService
    ) {}

    public async begin(user: User): Promise<MfaSetup> {
        if (user.mfaEnabled) {
            throw new HttpError(
                409,
                "MFA is already enabled."
            );
        }

        const secret = generateTotpSecret();

        if (!await this.users.beginMfaSetup(user, encryptSecret(secret))) {
            throw new HttpError(409, "MFA settings changed. Reload the account and try again.");
        }

        return {
            secret,
            otpauthUrl: createOtpAuthUrl(
                "AnglingMaster",
                user.email,
                secret
            )
        };
    }

    public async confirm(
        userId: number,
        code: string
    ): Promise<string[]> {
        const user = await this.users.findById(userId);

        if (!user?.isActive) {
            throw new HttpError(
                404,
                "User not found."
            );
        }

        if (user.mfaEnabled) {
            throw new HttpError(
                409,
                "MFA is already enabled."
            );
        }

        if (!user.mfaPendingSecretEncrypted) {
            throw new HttpError(
                400,
                "MFA setup has not been started."
            );
        }

        const normalizedCode = code?.trim();

        if (
            !normalizedCode ||
            !verifyTotp(
                decryptSecret(user.mfaPendingSecretEncrypted),
                normalizedCode
            )
        ) {
            throw new HttpError(
                400,
                "Invalid MFA code."
            );
        }

        const recoveryCodes = this.generateRecoveryCodes();

        if (!await this.users.commitMfaChange(user, true, user.mfaPendingSecretEncrypted, recoveryCodes.map(value => sha256(value)))) {
            throw new HttpError(409, "MFA setup changed. Start again with the current setup.");
        }

        return recoveryCodes;
    }

    public async disable(
        user: User,
        code?: string,
        recoveryCode?: string
    ): Promise<void> {
        if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
            throw new HttpError(
                409,
                "MFA is not enabled."
            );
        }

        await this.verifySecondFactor(
            user,
            code,
            recoveryCode
        );

        if (!await this.users.commitMfaChange(user, false, null, [])) {
            throw new HttpError(409, "MFA settings changed. Reload and try again.");
        }
    }

    public async regenerateRecoveryCodes(
        user: User,
        code?: string,
        recoveryCode?: string
    ): Promise<string[]> {
        if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
            throw new HttpError(
                409,
                "MFA is not enabled."
            );
        }

        await this.verifySecondFactor(
            user,
            code,
            recoveryCode
        );

        const recoveryCodes = this.generateRecoveryCodes();

        if (!await this.users.commitMfaChange(user, true, user.mfaSecretEncrypted, recoveryCodes.map(value => sha256(value)), false)) {
            throw new HttpError(409, "MFA settings changed. Reload and try again.");
        }

        return recoveryCodes;
    }

    public async issueAdminEmailLoginCode(
        user: User
    ): Promise<boolean> {
        if (
            user.role !== UserRole.ADMIN ||
            !user.mfaEnabled ||
            !env.ADMIN_ORDER_NOTIFICATION_EMAIL
        ) {
            return false;
        }

        const code = randomInt(0, 1_000_000)
            .toString()
            .padStart(6, "0");

        const codeHash = this.adminEmailCodeHash(
            user.id,
            code
        );

        const expiresAt = new Date(
            Date.now() + 10 * 60 * 1000
        );

        await this.adminEmailCodes.replaceActive(
            user.id,
            codeHash,
            expiresAt
        );

        try {
            await this.email.sendAdminLoginCode(
                env.ADMIN_ORDER_NOTIFICATION_EMAIL,
                code,
                user.id
            );
            return true;
        } catch (error) {
            console.error(
                "Admin login email code enqueue failed",
                error
            );
            return false;
        }
    }

    public async verifyLogin(
        user: User,
        code?: string,
        recoveryCode?: string,
        emailCode?: string
    ): Promise<void> {
        if (!user.mfaEnabled) {
            return;
        }

        const normalizedEmailCode = emailCode?.trim();

        if (
            user.role === UserRole.ADMIN &&
            normalizedEmailCode
        ) {
            if (
                /^\d{6}$/.test(normalizedEmailCode) &&
                await this.adminEmailCodes.consume(
                    user.id,
                    this.adminEmailCodeHash(
                        user.id,
                        normalizedEmailCode
                    )
                )
            ) {
                return;
            }

            throw new HttpError(
                401,
                "Invalid admin email code."
            );
        }

        await this.verifySecondFactor(
            user,
            code,
            recoveryCode
        );

        if (user.role === UserRole.ADMIN) {
            await this.adminEmailCodes.revokeForUser(
                user.id
            );
        }
    }

    private async verifySecondFactor(
        user: User,
        code?: string,
        recoveryCode?: string
    ): Promise<void> {
        const normalizedCode = code?.trim();

        if (
            normalizedCode &&
            user.mfaSecretEncrypted &&
            verifyTotp(
                decryptSecret(user.mfaSecretEncrypted),
                normalizedCode
            )
        ) {
            return;
        }

        const normalizedRecoveryCode = recoveryCode
            ?.trim()
            .toUpperCase();

        if (
            normalizedRecoveryCode &&
            await this.users.consumeRecoveryCode(
                user.id,
                sha256(normalizedRecoveryCode)
            )
        ) {
            return;
        }

        throw new HttpError(
            401,
            "MFA code or recovery code is required."
        );
    }

    private adminEmailCodeHash(
        userId: number,
        code: string
    ): string {
        return sha256(
            `${env.JWT_SECRET}|admin-email-login|${userId}|${code}`
        );
    }

    private generateRecoveryCodes(): string[] {
        return Array.from(
            { length: 8 },
            () => randomBytes(6)
                .toString("hex")
                .toUpperCase()
        );
    }
}

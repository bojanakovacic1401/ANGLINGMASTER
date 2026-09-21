import { randomBytes } from "crypto";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import { User } from "../Domain/models/User";
import { HttpError } from "../Middleware/errorMiddleware";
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
        private users: IUserRepository
    ) {}

    public async begin(user: User): Promise<MfaSetup> {
        if (user.mfaEnabled) {
            throw new HttpError(
                409,
                "MFA is already enabled."
            );
        }

        const secret = generateTotpSecret();

        await this.users.setMfa(
            user.id,
            false,
            encryptSecret(secret)
        );

        // Recovery codes are generated only after the TOTP code is confirmed.
        // This avoids exposing valid recovery codes for an unfinished MFA setup.
        await this.users.replaceRecoveryCodes(
            user.id,
            []
        );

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

        if (!user.mfaSecretEncrypted) {
            throw new HttpError(
                400,
                "MFA setup has not been started."
            );
        }

        const normalizedCode = code?.trim();

        if (
            !normalizedCode ||
            !verifyTotp(
                decryptSecret(user.mfaSecretEncrypted),
                normalizedCode
            )
        ) {
            throw new HttpError(
                400,
                "Invalid MFA code."
            );
        }

        const recoveryCodes = this.generateRecoveryCodes();

        await this.users.replaceRecoveryCodes(
            userId,
            recoveryCodes.map((value) => sha256(value))
        );

        await this.users.setMfa(
            userId,
            true,
            user.mfaSecretEncrypted
        );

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

        await this.users.setMfa(
            user.id,
            false,
            null
        );

        await this.users.replaceRecoveryCodes(
            user.id,
            []
        );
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

        await this.users.replaceRecoveryCodes(
            user.id,
            recoveryCodes.map((value) => sha256(value))
        );

        return recoveryCodes;
    }

    public async verifyLogin(
        user: User,
        code?: string,
        recoveryCode?: string
    ): Promise<void> {
        if (!user.mfaEnabled) {
            return;
        }

        await this.verifySecondFactor(
            user,
            code,
            recoveryCode
        );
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

    private generateRecoveryCodes(): string[] {
        return Array.from(
            { length: 8 },
            () => randomBytes(16)
                .toString("hex")
                .toUpperCase()
        );
    }
}

import { randomBytes } from "crypto";
import { IUserRepository } from "../Domain/repositories/IUserRepository";
import { User } from "../Domain/models/User";
import { HttpError } from "../Middleware/errorMiddleware";
import { createOtpAuthUrl, generateTotpSecret, verifyTotp } from "../utils/totp";
import { decryptSecret, encryptSecret, sha256 } from "../utils/security";
export class MfaService {
    public constructor(private users: IUserRepository) {}
    public async begin(user: User): Promise<{ secret: string; otpauthUrl: string; recoveryCodes: string[] }> {
        const secret = generateTotpSecret();
        await this.users.setMfa(user.id, false, encryptSecret(secret));
        const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(6).toString("hex").toUpperCase());
        await this.users.replaceRecoveryCodes(user.id, recoveryCodes.map(sha256));
        return { secret, otpauthUrl: createOtpAuthUrl("AnglingMaster", user.email, secret), recoveryCodes };
    }
    public async confirm(userId: number, code: string): Promise<void> {
        const user = await this.users.findById(userId);
        if (!user?.mfaSecretEncrypted || !verifyTotp(decryptSecret(user.mfaSecretEncrypted), code)) throw new HttpError(400, "Invalid MFA code.");
        await this.users.setMfa(userId, true, user.mfaSecretEncrypted);
    }
    public async disable(userId: number, code: string): Promise<void> {
        const user = await this.users.findById(userId);
        if (!user?.mfaEnabled || !user.mfaSecretEncrypted || !verifyTotp(decryptSecret(user.mfaSecretEncrypted), code)) throw new HttpError(400, "Invalid MFA code.");
        await this.users.setMfa(userId, false, null);
        await this.users.replaceRecoveryCodes(userId, []);
    }
    public async verifyLogin(user: User, code?: string, recoveryCode?: string): Promise<void> {
        if (!user.mfaEnabled) return;
        if (code && user.mfaSecretEncrypted && verifyTotp(decryptSecret(user.mfaSecretEncrypted), code)) return;
        if (recoveryCode && await this.users.consumeRecoveryCode(user.id, sha256(recoveryCode.trim().toUpperCase()))) return;
        throw new HttpError(401, "MFA code or recovery code is required.");
    }
}

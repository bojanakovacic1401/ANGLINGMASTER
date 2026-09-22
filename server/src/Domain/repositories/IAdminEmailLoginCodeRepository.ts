export interface IAdminEmailLoginCodeRepository {
    replaceActive(
        userId: number,
        codeHash: string,
        expiresAt: Date
    ): Promise<void>;

    consume(
        userId: number,
        codeHash: string
    ): Promise<boolean>;

    revokeForUser(userId: number): Promise<void>;
}

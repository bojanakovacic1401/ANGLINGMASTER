export type ConfirmedEmailChange = {
    userId: number;
    oldEmail: string;
    newEmail: string;
};

export interface IEmailChangeRepository {
    create(
        userId: number,
        tokenHash: string,
        newEmail: string,
        expiresAt: Date
    ): Promise<void>;

    confirm(
        tokenHash: string
    ): Promise<ConfirmedEmailChange | null>;

    cleanupExpired(): Promise<number>;
}

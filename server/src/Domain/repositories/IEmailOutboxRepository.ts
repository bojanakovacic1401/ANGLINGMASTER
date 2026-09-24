import { EmailOutboxStatus, EmailTemplate } from "../enums/Email";

export type CreateEmailOutboxInput = {
    recipient: string;
    template: EmailTemplate;
    encryptedPayload: string;
    dedupeKey: string;
    maxAttempts?: number;
};

export type EmailOutboxRecord = {
    id: number;
    recipient: string;
    template: EmailTemplate;
    encryptedPayload: string;
    dedupeKey: string;
    status: EmailOutboxStatus;
    attempts: number;
    maxAttempts: number;
    providerMessageId: string | null;
    nextAttemptAt: Date;
    lockedAt: Date | null;
    lockedBy: string | null;
    lastError: string | null;
    sentAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
};

export interface IEmailOutboxRepository {
    enqueue(input: CreateEmailOutboxInput): Promise<void>;
    claimNext(workerId: string): Promise<EmailOutboxRecord | null>;
    markSent(id: number, providerMessageId: string | null, leaseToken: string): Promise<void>;
    markForRetry(id: number, error: string, nextAttemptAt: Date, leaseToken: string): Promise<void>;
    markFailed(id: number, error: string, leaseToken: string): Promise<void>;
}

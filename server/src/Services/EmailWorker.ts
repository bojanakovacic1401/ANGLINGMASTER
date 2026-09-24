import { randomUUID } from "crypto";
import { IEmailOutboxRepository } from "../Domain/repositories/IEmailOutboxRepository";
import {
    EmailDeliveryError,
    IEmailProvider,
    EmailMessage
} from "../Integrations/email/IEmailProvider";
import { decryptSecret } from "../utils/security";

export class EmailWorker {
    private readonly workerId = randomUUID();
    private processing = false;

    public constructor(
        private outbox: IEmailOutboxRepository,
        private provider: IEmailProvider
    ) {}

    public async processPending(
        limit = 10
    ): Promise<number> {
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
            throw new Error("Email worker limit must be between 1 and 100.");
        }

        if (this.processing) {
            return 0;
        }

        this.processing = true;

        try {
            let processed = 0;

            for (let index = 0; index < limit; index += 1) {
                const job = await this.outbox.claimNext(this.workerId);

                if (!job) {
                    break;
                }

                const leaseToken = job.lockedBy;
                if (!leaseToken) throw new Error("Claimed email has no lease token.");
                let message: EmailMessage;

                try {
                    message = this.parseMessage(
                        decryptSecret(job.encryptedPayload)
                    );
                } catch (error) {
                    await this.outbox.markFailed(
                        job.id,
                        this.errorMessage(error), leaseToken
                    );
                    processed += 1;
                    continue;
                }

                try {
                    const result = await this.provider.send(
                        message,
                        job.dedupeKey
                    );

                    await this.outbox.markSent(
                        job.id,
                        result.providerMessageId, leaseToken
                    );
                } catch (error) {
                    const errorMessage = this.errorMessage(error);
                    const retryable = !(error instanceof EmailDeliveryError) ||
                        error.retryable;

                    if (!retryable || job.attempts >= job.maxAttempts) {
                        await this.outbox.markFailed(
                            job.id,
                            errorMessage, leaseToken
                        );
                    } else {
                        await this.outbox.markForRetry(
                            job.id,
                            errorMessage,
                            this.nextAttemptAt(job.attempts), leaseToken
                        );
                    }
                }

                processed += 1;
            }

            return processed;
        } finally {
            this.processing = false;
        }
    }

    private parseMessage(value: string): EmailMessage {
        const parsed = JSON.parse(value) as Partial<EmailMessage>;

        if (
            !parsed ||
            typeof parsed.to !== "string" ||
            typeof parsed.subject !== "string" ||
            typeof parsed.text !== "string" ||
            (parsed.html !== undefined && typeof parsed.html !== "string") ||
            (parsed.replyTo !== undefined && (
                typeof parsed.replyTo !== "string" || parsed.replyTo.length > 254 ||
                !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(parsed.replyTo)
            ))
        ) {
            throw new Error("Invalid email outbox payload.");
        }

        return {
            to: parsed.to,
            subject: parsed.subject,
            text: parsed.text,
            ...(parsed.html ? { html: parsed.html } : {}),
            ...(parsed.replyTo ? { replyTo: parsed.replyTo } : {})
        };
    }

    private nextAttemptAt(attempt: number): Date {
        const delaysMinutes = [1, 5, 15, 60, 180, 360, 720, 1440];
        const minutes = delaysMinutes[Math.min(attempt - 1, delaysMinutes.length - 1)];
        return new Date(Date.now() + minutes * 60_000);
    }

    private errorMessage(error: unknown): string {
        if (error instanceof Error) {
            return error.message.slice(0, 500);
        }

        return "Unknown email delivery error.";
    }
}

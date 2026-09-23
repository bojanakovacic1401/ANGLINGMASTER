export type EmailMessage = {
    to: string;
    subject: string;
    text: string;
    html?: string;
    replyTo?: string;
};

export type EmailSendResult = {
    providerMessageId: string | null;
};

export class EmailDeliveryError extends Error {
    public constructor(
        message: string,
        public readonly retryable: boolean
    ) {
        super(message);
        this.name = "EmailDeliveryError";
    }
}

export interface IEmailProvider {
    readonly name: string;

    send(
        message: EmailMessage,
        idempotencyKey: string
    ): Promise<EmailSendResult>;
}

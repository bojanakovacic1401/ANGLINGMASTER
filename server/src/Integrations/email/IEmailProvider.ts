export type EmailMessage = {
    to: string;
    subject: string;
    text: string;
    html?: string;
};

export type EmailSendResult = {
    providerMessageId: string | null;
};

export interface IEmailProvider {
    readonly name: string;

    send(
        message: EmailMessage,
        idempotencyKey: string
    ): Promise<EmailSendResult>;
}

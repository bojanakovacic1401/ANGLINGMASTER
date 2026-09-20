import {
    EmailMessage,
    EmailSendResult,
    IEmailProvider
} from "./IEmailProvider";

export class ResendEmailProvider implements IEmailProvider {
    public readonly name = "resend";

    public constructor(
        private apiKey: string,
        private from: string,
        private replyTo: string | null
    ) {}

    public async send(
        message: EmailMessage,
        idempotencyKey: string
    ): Promise<EmailSendResult> {
        const response = await fetch(
            "https://api.resend.com/emails",
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${this.apiKey}`,
                    "Content-Type": "application/json",
                    "Idempotency-Key": idempotencyKey
                },
                body: JSON.stringify({
                    from: this.from,
                    to: [message.to],
                    subject: message.subject,
                    text: message.text,
                    ...(message.html ? { html: message.html } : {}),
                    ...(this.replyTo ? { reply_to: this.replyTo } : {})
                }),
                signal: AbortSignal.timeout(15_000)
            }
        );

        const body = await this.readJson(response);

        if (!response.ok) {
            const details = this.errorDetails(body);
            throw new Error(
                `Resend email request failed (${response.status})${details ? `: ${details}` : "."}`
            );
        }

        const id = this.stringValue(body, "id");

        if (!id) {
            throw new Error("Resend did not return an email id.");
        }

        return {
            providerMessageId: id
        };
    }

    private async readJson(
        response: Response
    ): Promise<Record<string, unknown>> {
        try {
            const value = await response.json();
            return value && typeof value === "object"
                ? value as Record<string, unknown>
                : {};
        } catch {
            return {};
        }
    }

    private errorDetails(
        body: Record<string, unknown>
    ): string | null {
        return (
            this.stringValue(body, "message") ??
            this.stringValue(body, "name") ??
            null
        );
    }

    private stringValue(
        body: Record<string, unknown>,
        key: string
    ): string | null {
        const value = body[key];
        return typeof value === "string" && value.trim()
            ? value.trim()
            : null;
    }
}

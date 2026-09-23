import {
    EmailDeliveryError,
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
                    ...((message.replyTo ?? this.replyTo) ? { reply_to: message.replyTo ?? this.replyTo } : {})
                }),
                signal: AbortSignal.timeout(15_000)
            }
        );

        const body = await this.readJson(response);

        if (!response.ok) {
            const details = this.errorDetails(body);
            const retryable = this.isRetryable(response.status, body);

            throw new EmailDeliveryError(
                `Resend email request failed (${response.status})${details ? `: ${details}` : "."}`,
                retryable
            );
        }

        const id = this.stringValue(body, "id");

        if (!id) {
            throw new EmailDeliveryError(
                "Resend did not return an email id.",
                false
            );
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

    private isRetryable(
        status: number,
        body: Record<string, unknown>
    ): boolean {
        if (status === 409) {
            return this.stringValue(body, "name") ===
                "concurrent_idempotent_requests";
        }

        return status === 408 || status === 429 || status >= 500;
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

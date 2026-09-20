import { randomUUID } from "crypto";
import { env } from "../../config/env";
import {
    EmailMessage,
    EmailSendResult,
    IEmailProvider
} from "./IEmailProvider";
import { ResendEmailProvider } from "./ResendEmailProvider";

class ConsoleEmailProvider implements IEmailProvider {
    public readonly name = "console";

    public async send(
        message: EmailMessage,
        idempotencyKey: string
    ): Promise<EmailSendResult> {
        const providerMessageId = `console-${randomUUID()}`;

        console.log(
            JSON.stringify(
                {
                    type: "email",
                    provider: this.name,
                    providerMessageId,
                    idempotencyKey,
                    ...message
                },
                null,
                2
            )
        );

        return {
            providerMessageId
        };
    }
}

export function createEmailProvider(): IEmailProvider {
    if (env.EMAIL_PROVIDER === "console") {
        return new ConsoleEmailProvider();
    }

    if (env.EMAIL_PROVIDER === "resend") {
        if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
            throw new Error(
                "RESEND_API_KEY and EMAIL_FROM are required when EMAIL_PROVIDER=resend."
            );
        }

        return new ResendEmailProvider(
            env.RESEND_API_KEY,
            env.EMAIL_FROM,
            env.EMAIL_REPLY_TO
        );
    }

    throw new Error(`Unsupported email provider: ${env.EMAIL_PROVIDER}`);
}

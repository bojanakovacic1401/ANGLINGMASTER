import { env } from "../../config/env";
import { IEmailProvider, EmailMessage } from "./IEmailProvider";

class ConsoleEmailProvider implements IEmailProvider {
    public async send(message: EmailMessage): Promise<void> {
        console.log(JSON.stringify({ type: "email", ...message }));
    }
}

class ExternalEmailProvider implements IEmailProvider {
    public async send(_message: EmailMessage): Promise<void> {
        throw new Error("Real email adapter is not configured. Add the provider-specific adapter before production.");
    }
}

export function createEmailProvider(): IEmailProvider {
    return env.EMAIL_PROVIDER === "console" ? new ConsoleEmailProvider() : new ExternalEmailProvider();
}

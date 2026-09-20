import {
    createHash,
    createHmac,
    randomUUID
} from "crypto";
import { RefundOperation } from "../../Domain/enums/PaymentLifecycle";
import { env } from "../../config/env";
import { safeEqual } from "../../utils/security";
import {
    IPaymentGateway,
    PaymentWebhookEvent,
    RefundPaymentInput,
    RefundPaymentResult,
    StartPaymentInput,
    StartPaymentResult
} from "./IPaymentGateway";
import { OtpPaymentGateway } from "./OtpPaymentGateway";

const MONEY_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

class MockPaymentGateway implements IPaymentGateway {
    public readonly name = "mock";
    public readonly refundExecutionMode = "automatic" as const;

    public async startPayment(
        input: StartPaymentInput
    ): Promise<StartPaymentResult> {
        const digest = createHash("sha256")
            .update(`${this.name}:${input.idempotencyKey}`)
            .digest("hex")
            .slice(0, 32);

        const providerPaymentId = `mock_${digest}`;
        const url = new URL(
            "/api/payments/mock/checkout",
            env.API_PUBLIC_URL
        );

        url.searchParams.set("payment", providerPaymentId);

        return {
            providerPaymentId,
            checkout: {
                type: "redirect",
                url: url.toString()
            }
        };
    }

    public async verifyWebhook(
        rawBody: Buffer,
        headers: Record<string, string | string[] | undefined>
    ): Promise<PaymentWebhookEvent> {
        const headerValue = headers["x-angling-signature"];
        const signature = Array.isArray(headerValue)
            ? headerValue[0]
            : headerValue;

        if (!env.PAYMENT_WEBHOOK_SECRET) {
            throw new Error("PAYMENT_WEBHOOK_SECRET is not configured.");
        }

        const expected = createHmac(
            "sha256",
            env.PAYMENT_WEBHOOK_SECRET
        )
            .update(rawBody)
            .digest("hex");

        if (!signature || !safeEqual(signature, expected)) {
            throw new Error("Invalid mock payment webhook signature.");
        }

        let parsed: unknown;

        try {
            parsed = JSON.parse(rawBody.toString("utf8"));
        } catch {
            throw new Error("Invalid mock payment webhook JSON.");
        }

        if (!this.isWebhookEvent(parsed)) {
            throw new Error("Invalid mock payment webhook payload.");
        }

        return {
            ...parsed,
            currency: parsed.currency.toUpperCase()
        };
    }

    public async refund(
        input: RefundPaymentInput
    ): Promise<RefundPaymentResult> {
        return {
            providerRefundId: `mock_refund_${randomUUID()}`,
            succeeded: true,
            operation: input.operation ?? RefundOperation.RETURN
        };
    }

    private isWebhookEvent(value: unknown): value is PaymentWebhookEvent {
        if (!value || typeof value !== "object") {
            return false;
        }

        const event = value as Record<string, unknown>;

        return (
            typeof event.eventId === "string" &&
            event.eventId.length > 0 &&
            event.eventId.length <= 180 &&
            typeof event.providerPaymentId === "string" &&
            event.providerPaymentId.length > 0 &&
            event.providerPaymentId.length <= 180 &&
            typeof event.orderReference === "string" &&
            event.orderReference.length > 0 &&
            event.orderReference.length <= 100 &&
            (
                event.status === "pending" ||
                event.status === "paid" ||
                event.status === "failed"
            ) &&
            typeof event.amount === "string" &&
            MONEY_PATTERN.test(event.amount) &&
            typeof event.currency === "string" &&
            CURRENCY_PATTERN.test(event.currency.toUpperCase())
        );
    }
}

export function createPaymentGateway(): IPaymentGateway {
    if (env.PAYMENT_PROVIDER === "mock") {
        return new MockPaymentGateway();
    }

    if (env.PAYMENT_PROVIDER === "otp") {
        return new OtpPaymentGateway();
    }

    throw new Error(
        `Unsupported PAYMENT_PROVIDER: ${env.PAYMENT_PROVIDER}`
    );
}

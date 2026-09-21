import { createHmac } from "crypto";
import { env } from "../../config/env";
import { safeEqual, sha256 } from "../../utils/security";
import {
    IPaymentGateway,
    PaymentGatewayOperationError,
    PaymentWebhookEvent,
    RefundPaymentInput,
    RefundPaymentResult,
    StartPaymentInput,
    StartPaymentResult
} from "./IPaymentGateway";

const MONEY_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const ORDER_REFERENCE_PATTERN = /^[A-Za-z0-9-]{1,78}$/;

const CURRENCY_TO_NUMERIC: Record<string, string> = {
    RSD: "941",
    EUR: "978"
};

const NUMERIC_TO_CURRENCY: Record<string, string> = {
    "941": "RSD",
    "978": "EUR"
};

export class OtpPaymentGateway implements IPaymentGateway {
    public readonly name = "otp";
    public readonly refundExecutionMode =
        env.OTP_REFUND_MODE === "api" ? "automatic" as const : "manual" as const;

    public async startPayment(
        input: StartPaymentInput
    ): Promise<StartPaymentResult> {
        const storeName = this.requireOtpValue(
            env.OTP_STORE_NAME,
            "OTP_STORE_NAME"
        );

        const sharedSecret = this.requireOtpValue(
            env.OTP_SHARED_SECRET,
            "OTP_SHARED_SECRET"
        );

        const formUrl = this.requireOtpValue(
            env.OTP_FORM_URL,
            "OTP_FORM_URL"
        );

        if (!MONEY_PATTERN.test(input.amount)) {
            throw new Error("OTP payment amount has invalid format.");
        }

        if (!ORDER_REFERENCE_PATTERN.test(input.providerOrderReference)) {
            throw new Error(
                "OTP order reference may contain only letters, digits and hyphen."
            );
        }

        const currency = input.currency.toUpperCase();
        const numericCurrency = CURRENCY_TO_NUMERIC[currency];

        if (!numericCurrency) {
            throw new Error(`OTP currency ${currency} is not configured.`);
        }

        const txndatetime = this.formatTransactionDate(new Date());

        const fields: Record<string, string> = {
            authenticateTransaction: "true",
            bcountry: input.countryCode.toUpperCase(),
            bname: input.customerName,
            chargetotal: this.normalizeAmount(input.amount),
            checkoutoption: "combinedpage",
            currency: numericCurrency,
            email: input.customerEmail,
            hash_algorithm: "HMACSHA256",
            oid: input.providerOrderReference,
            phone: input.customerPhone,
            responseFailURL:
                `${env.API_PUBLIC_URL}/api/payments/otp/return/failure`,
            responseSuccessURL:
                `${env.API_PUBLIC_URL}/api/payments/otp/return/success`,
            storename: storeName,
            timezone: env.OTP_TIMEZONE,
            transactionNotificationURL:
                `${env.API_PUBLIC_URL}/api/payments/webhook`,
            txndatetime,
            txntype: "sale"
        };

        if (input.addressLine) {
            fields.baddr1 = input.addressLine;
        }

        if (input.city) {
            fields.bcity = input.city;
        }

        if (input.postalCode) {
            fields.bzip = input.postalCode;
        }

        fields.hashExtended = this.createRequestHash(
            fields,
            sharedSecret
        );

        return {
            // OTP/Fiserv assigns ipgTransactionId only after the transaction
            // has reached the gateway, so it is attached from the notification.
            providerPaymentId: null,
            checkout: {
                type: "form_post",
                action: formUrl,
                fields
            }
        };
    }

    public async verifyWebhook(
        rawBody: Buffer,
        _headers: Record<string, string | string[] | undefined>
    ): Promise<PaymentWebhookEvent> {
        const storeName = this.requireOtpValue(
            env.OTP_STORE_NAME,
            "OTP_STORE_NAME"
        );

        const sharedSecret = this.requireOtpValue(
            env.OTP_SHARED_SECRET,
            "OTP_SHARED_SECRET"
        );

        const params = new URLSearchParams(rawBody.toString("utf8"));

        const providerPaymentId = this.requireField(
            params,
            "ipgTransactionId"
        );

        const orderReference = this.requireField(params, "oid");
        const amount = this.requireField(params, "chargetotal");
        const numericCurrency = this.requireField(params, "currency");
        const txndatetime = this.requireField(params, "txndatetime");
        const receivedStoreName = this.requireField(params, "storename");
        const approvalCode = this.requireField(params, "approval_code");
        const notificationHash = this.requireField(
            params,
            "notification_hash"
        );

        const hashAlgorithm = (
            params.get("hash_algorithm") ?? "HMACSHA256"
        ).toUpperCase();

        if (receivedStoreName !== storeName) {
            throw new Error("OTP notification storename mismatch.");
        }

        if (hashAlgorithm !== "HMACSHA256") {
            throw new Error(
                `Unsupported OTP notification hash algorithm: ${hashAlgorithm}`
            );
        }

        const signedValue = [
            amount,
            numericCurrency,
            txndatetime,
            receivedStoreName,
            approvalCode
        ].join("|");

        const expectedHash = createHmac(
            "sha256",
            sharedSecret
        )
            .update(signedValue, "utf8")
            .digest("base64");

        if (!safeEqual(notificationHash.trim(), expectedHash)) {
            throw new Error("Invalid OTP notification signature.");
        }

        const currency = NUMERIC_TO_CURRENCY[numericCurrency];

        if (!currency) {
            throw new Error(
                `Unsupported OTP notification currency: ${numericCurrency}`
            );
        }

        if (!MONEY_PATTERN.test(amount)) {
            throw new Error("Invalid OTP notification amount.");
        }

        if (!ORDER_REFERENCE_PATTERN.test(orderReference)) {
            throw new Error("Invalid OTP notification order reference.");
        }

        const rawStatus = (params.get("status") ?? "").toUpperCase();

        let status: PaymentWebhookEvent["status"];

        if (
            rawStatus === "APPROVED" &&
            approvalCode.toUpperCase().startsWith("Y")
        ) {
            status = "paid";
        } else if (rawStatus === "WAITING") {
            status = "pending";
        } else {
            status = "failed";
        }

        return {
            // Hashing the complete raw body makes exact retries idempotent,
            // while still allowing a later WAITING -> APPROVED update.
            eventId: `otp_${sha256(rawBody)}`,
            providerPaymentId,
            orderReference,
            status,
            amount: this.normalizeAmount(amount),
            currency
        };
    }

    public async refund(
        input: RefundPaymentInput
    ): Promise<RefundPaymentResult> {
        if (this.refundExecutionMode !== "automatic") {
            throw new PaymentGatewayOperationError(
                "OTP refund/void is configured for merchant-portal execution.",
                false
            );
        }

        const apiBaseUrl = this.requireOtpValue(
            env.OTP_API_BASE_URL,
            "OTP_API_BASE_URL"
        );

        const apiKey = this.requireOtpValue(
            env.OTP_API_KEY,
            "OTP_API_KEY"
        );

        const apiSecret = this.requireOtpValue(
            env.OTP_API_SECRET,
            "OTP_API_SECRET"
        );

        if (!input.providerPaymentId || input.providerPaymentId.length > 180) {
            throw new Error("OTP provider payment id is invalid.");
        }

        if (!MONEY_PATTERN.test(input.amount)) {
            throw new Error("OTP refund amount has invalid format.");
        }

        const currency = input.currency.toUpperCase();

        if (!CURRENCY_TO_NUMERIC[currency]) {
            throw new Error(`OTP refund currency ${currency} is not configured.`);
        }

        const body: Record<string, unknown> =
            input.operation === "void"
                ? {
                    requestType: "VoidTransaction",
                    ...(input.reason ? { comments: input.reason } : {})
                }
                : {
                    requestType: "ReturnTransaction",
                    transactionAmount: {
                        total: this.normalizeAmount(input.amount),
                        currency
                    },
                    ...(input.reason ? { comments: input.reason } : {})
                };

        const requestBody = JSON.stringify(body);
        const timestamp = Date.now().toString();
        const rawSignature =
            apiKey +
            input.providerRequestId +
            timestamp +
            requestBody;

        const messageSignature = createHmac(
            "sha256",
            apiSecret
        )
            .update(rawSignature, "utf8")
            .digest("base64");

        const base = apiBaseUrl.replace(/\/$/, "");
        const url = new URL(
            `${base}/payments/${encodeURIComponent(input.providerPaymentId)}`
        );

        if (env.OTP_STORE_ID) {
            url.searchParams.set("storeId", env.OTP_STORE_ID);
        }

        let response: Response;

        try {
            response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Client-Request-Id": input.providerRequestId,
                    "Api-Key": apiKey,
                    "Timestamp": timestamp,
                    "Message-Signature": messageSignature
                },
                body: requestBody,
                signal: AbortSignal.timeout(15_000)
            });
        } catch (error) {
            throw new PaymentGatewayOperationError(
                `OTP refund request could not be completed: ${
                    error instanceof Error ? error.message : "network error"
                }`,
                true
            );
        }

        const responseText = await response.text();
        let payload: Record<string, unknown> = {};

        if (responseText) {
            try {
                const parsed = JSON.parse(responseText) as unknown;

                if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                    payload = parsed as Record<string, unknown>;
                }
            } catch {
                // Keep a generic error below; never expose raw provider HTML/body.
            }
        }

        if (!response.ok) {
            const retryable =
                response.status === 429 || response.status >= 500;

            throw new PaymentGatewayOperationError(
                `OTP refund request was rejected with HTTP ${response.status}.`,
                retryable
            );
        }

        const transactionStatus = String(
            payload.transactionStatus ?? payload.transactionResult ?? ""
        ).toUpperCase();

        if (transactionStatus && transactionStatus !== "APPROVED") {
            throw new PaymentGatewayOperationError(
                "OTP did not approve the refund operation.",
                false
            );
        }

        const providerRefundId = String(
            payload.ipgTransactionId ?? ""
        ).trim();

        if (!providerRefundId || providerRefundId.length > 180) {
            throw new PaymentGatewayOperationError(
                "OTP refund response did not contain a valid transaction id.",
                true
            );
        }

        return {
            providerRefundId,
            succeeded: true,
            operation: input.operation
        };
    }

    private createRequestHash(
        fields: Record<string, string>,
        sharedSecret: string
    ): string {
        const values = Object.entries(fields)
            .filter(([name, value]) => {
                return name !== "hashExtended" && value.length > 0;
            })
            .sort(([left], [right]) => {
                if (left < right) return -1;
                if (left > right) return 1;
                return 0;
            })
            .map(([, value]) => value);

        return createHmac("sha256", sharedSecret)
            .update(values.join("|"), "utf8")
            .digest("base64");
    }

    private normalizeAmount(value: string): string {
        const [whole, decimals = ""] = value.split(".");
        return `${whole}.${decimals.padEnd(2, "0").slice(0, 2)}`;
    }

    private formatTransactionDate(date: Date): string {
        const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: env.OTP_TIMEZONE,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false
        }).formatToParts(date);

        const get = (type: Intl.DateTimeFormatPartTypes): string => {
            const part = parts.find((item) => item.type === type);

            if (!part) {
                throw new Error("Could not format OTP transaction date.");
            }

            return part.value;
        };

        return (
            `${get("year")}:${get("month")}:${get("day")}-` +
            `${get("hour")}:${get("minute")}:${get("second")}`
        );
    }

    private requireField(
        params: URLSearchParams,
        field: string
    ): string {
        const value = params.get(field)?.trim();

        if (!value) {
            throw new Error(`Missing OTP notification field: ${field}`);
        }

        return value;
    }

    private requireOtpValue(
        value: string | null,
        name: string
    ): string {
        if (!value) {
            throw new Error(`${name} is not configured.`);
        }

        return value;
    }
}

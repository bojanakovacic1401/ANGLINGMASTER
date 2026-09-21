import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
    const value = process.env[name]?.trim();

    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
}

function optional(name: string, fallback: string): string {
    return process.env[name]?.trim() || fallback;
}

function optionalNullable(name: string): string | null {
    const value = process.env[name]?.trim();
    return value || null;
}

function optionalBoolean(name: string, fallback: boolean): boolean {
    const raw = process.env[name]?.trim().toLowerCase();

    if (!raw) {
        return fallback;
    }

    if (raw === "true") {
        return true;
    }

    if (raw === "false") {
        return false;
    }

    throw new Error(`${name} must be either 'true' or 'false'.`);
}

const nodeEnv = optional("NODE_ENV", "development");
const port = Number(process.env.PORT ?? "5000");

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port.");
}

const jwtSecret = required("JWT_SECRET");

if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long.");
}

const dataEncryptionKey = required("DATA_ENCRYPTION_KEY");

if (!/^[a-fA-F0-9]{64}$/.test(dataEncryptionKey)) {
    throw new Error(
        "DATA_ENCRYPTION_KEY must be exactly 64 hexadecimal characters."
    );
}

const paymentProvider = optional("PAYMENT_PROVIDER", "mock").toLowerCase();
const emailProvider = optional("EMAIL_PROVIDER", "console").toLowerCase();
const fiscalProvider = optional("FISCAL_PROVIDER", "mock").toLowerCase();
const storageProvider = optional("STORAGE_PROVIDER", "disabled").toLowerCase();

const s3Endpoint = optionalNullable("S3_ENDPOINT");
const s3Region = optional("S3_REGION", "auto");
const s3Bucket = optionalNullable("S3_BUCKET");
const s3AccessKeyId = optionalNullable("S3_ACCESS_KEY_ID");
const s3SecretAccessKey = optionalNullable("S3_SECRET_ACCESS_KEY");
const s3PublicBaseUrl = optionalNullable("S3_PUBLIC_BASE_URL");
const s3ForcePathStyle = optionalBoolean("S3_FORCE_PATH_STYLE", false);

const productImageMaxBytes = Number(
    process.env.PRODUCT_IMAGE_MAX_BYTES ?? String(8 * 1024 * 1024)
);
const productImageMaxCount = Number(
    process.env.PRODUCT_IMAGE_MAX_COUNT ?? "10"
);
const productImageUploadExpiresSeconds = Number(
    process.env.PRODUCT_IMAGE_UPLOAD_EXPIRES_SECONDS ?? "600"
);

const paymentWebhookSecret = optionalNullable("PAYMENT_WEBHOOK_SECRET");

const otpStoreName = optionalNullable("OTP_STORE_NAME");
const otpSharedSecret = optionalNullable("OTP_SHARED_SECRET");
const otpFormUrl = optionalNullable("OTP_FORM_URL");
const otpTimezone = optional("OTP_TIMEZONE", "Europe/Belgrade");
const otpApiBaseUrl = optionalNullable("OTP_API_BASE_URL");
const otpApiKey = optionalNullable("OTP_API_KEY");
const otpApiSecret = optionalNullable("OTP_API_SECRET");
const otpStoreId = optionalNullable("OTP_STORE_ID");
const otpRefundMode = optional("OTP_REFUND_MODE", "portal").toLowerCase();

const resendApiKey = optionalNullable("RESEND_API_KEY");
const emailFrom = optionalNullable("EMAIL_FROM");
const emailReplyTo = optionalNullable("EMAIL_REPLY_TO");

const fiscalShippingTaxLabel = optionalNullable(
    "FISCAL_SHIPPING_TAX_LABEL"
);

if (paymentProvider !== "mock" && paymentProvider !== "otp") {
    throw new Error(
        "PAYMENT_PROVIDER must currently be either 'mock' or 'otp'."
    );
}

if (emailProvider !== "console" && emailProvider !== "resend") {
    throw new Error(
        "EMAIL_PROVIDER must currently be either 'console' or 'resend'."
    );
}

if (fiscalProvider !== "mock" && fiscalProvider !== "external") {
    throw new Error(
        "FISCAL_PROVIDER must currently be either 'mock' or 'external'."
    );
}

if (paymentProvider === "mock" && !paymentWebhookSecret) {
    throw new Error(
        "PAYMENT_WEBHOOK_SECRET is required when PAYMENT_PROVIDER=mock."
    );
}

if (paymentProvider === "otp") {
    if (!otpStoreName) {
        throw new Error(
            "OTP_STORE_NAME is required when PAYMENT_PROVIDER=otp."
        );
    }

    if (!otpSharedSecret) {
        throw new Error(
            "OTP_SHARED_SECRET is required when PAYMENT_PROVIDER=otp."
        );
    }

    if (!otpFormUrl) {
        throw new Error(
            "OTP_FORM_URL is required when PAYMENT_PROVIDER=otp."
        );
    }

    try {
        const parsed = new URL(otpFormUrl);

        if (parsed.protocol !== "https:") {
            throw new Error();
        }
    } catch {
        throw new Error("OTP_FORM_URL must be a valid HTTPS URL.");
    }
}


if (otpRefundMode !== "portal" && otpRefundMode !== "api") {
    throw new Error("OTP_REFUND_MODE must be either 'portal' or 'api'.");
}

const anyOtpApiCredential = Boolean(
    otpApiBaseUrl || otpApiKey || otpApiSecret || otpStoreId
);

if (anyOtpApiCredential) {
    if (!otpApiBaseUrl || !otpApiKey || !otpApiSecret) {
        throw new Error(
            "OTP_API_BASE_URL, OTP_API_KEY and OTP_API_SECRET must be configured together."
        );
    }

    try {
        const parsed = new URL(otpApiBaseUrl);

        if (parsed.protocol !== "https:") {
            throw new Error();
        }
    } catch {
        throw new Error("OTP_API_BASE_URL must be a valid HTTPS URL.");
    }
}


if (
    paymentProvider === "otp" &&
    otpRefundMode === "api" &&
    (!otpApiBaseUrl || !otpApiKey || !otpApiSecret)
) {
    throw new Error(
        "OTP REST API credentials are required when OTP_REFUND_MODE=api."
    );
}

if (emailProvider === "resend") {
    if (!resendApiKey) {
        throw new Error(
            "RESEND_API_KEY is required when EMAIL_PROVIDER=resend."
        );
    }

    if (!emailFrom) {
        throw new Error(
            "EMAIL_FROM is required when EMAIL_PROVIDER=resend."
        );
    }

    if (resendApiKey.length < 20) {
        throw new Error("RESEND_API_KEY does not look valid.");
    }

    if (emailFrom.length > 320) {
        throw new Error("EMAIL_FROM is too long.");
    }

    if (emailReplyTo && emailReplyTo.length > 320) {
        throw new Error("EMAIL_REPLY_TO is too long.");
    }
}

if (fiscalShippingTaxLabel && fiscalShippingTaxLabel.length > 10) {
    throw new Error("FISCAL_SHIPPING_TAX_LABEL must be at most 10 characters.");
}

if (storageProvider !== "disabled" && storageProvider !== "s3") {
    throw new Error("STORAGE_PROVIDER must currently be either 'disabled' or 's3'.");
}

if (
    !Number.isInteger(productImageMaxBytes) ||
    productImageMaxBytes < 1024 ||
    productImageMaxBytes > 25 * 1024 * 1024
) {
    throw new Error(
        "PRODUCT_IMAGE_MAX_BYTES must be an integer between 1024 and 26214400."
    );
}

if (
    !Number.isInteger(productImageMaxCount) ||
    productImageMaxCount < 1 ||
    productImageMaxCount > 20
) {
    throw new Error(
        "PRODUCT_IMAGE_MAX_COUNT must be an integer between 1 and 20."
    );
}

if (
    !Number.isInteger(productImageUploadExpiresSeconds) ||
    productImageUploadExpiresSeconds < 60 ||
    productImageUploadExpiresSeconds > 3600
) {
    throw new Error(
        "PRODUCT_IMAGE_UPLOAD_EXPIRES_SECONDS must be between 60 and 3600."
    );
}

if (storageProvider === "s3") {
    if (!s3Bucket || !s3AccessKeyId || !s3SecretAccessKey || !s3PublicBaseUrl) {
        throw new Error(
            "S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and S3_PUBLIC_BASE_URL are required when STORAGE_PROVIDER=s3."
        );
    }

    if (!s3Region) {
        throw new Error("S3_REGION is required when STORAGE_PROVIDER=s3.");
    }

    if (s3Endpoint) {
        try {
            const parsed = new URL(s3Endpoint);

            if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
                throw new Error();
            }

            if (nodeEnv === "production" && parsed.protocol !== "https:") {
                throw new Error();
            }
        } catch {
            throw new Error(
                "S3_ENDPOINT must be a valid URL and HTTPS in production."
            );
        }
    }

    try {
        const parsed = new URL(s3PublicBaseUrl);

        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            throw new Error();
        }

        if (nodeEnv === "production" && parsed.protocol !== "https:") {
            throw new Error();
        }
    } catch {
        throw new Error(
            "S3_PUBLIC_BASE_URL must be a valid URL and HTTPS in production."
        );
    }
}

if (nodeEnv === "production") {
    if (paymentProvider === "mock") {
        throw new Error("Mock payment provider is forbidden in production.");
    }

    if (emailProvider === "console") {
        throw new Error("Console email provider is forbidden in production.");
    }

    if (fiscalProvider === "mock") {
        throw new Error("Mock fiscal provider is forbidden in production.");
    }

    if (storageProvider === "disabled") {
        throw new Error("Storage provider must be configured in production.");
    }
}

const dbPort = Number(process.env.DB_PORT ?? "3306");

if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) {
    throw new Error("DB_PORT must be a valid TCP port.");
}

const lowStockThreshold = Number(process.env.LOW_STOCK_THRESHOLD ?? "5");

if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    throw new Error("LOW_STOCK_THRESHOLD must be a non-negative integer.");
}

const reservationMinutes = Number(process.env.RESERVATION_MINUTES ?? "15");

if (!Number.isInteger(reservationMinutes) || reservationMinutes < 1) {
    throw new Error("RESERVATION_MINUTES must be a positive integer.");
}

const paymentReservationGraceMinutes = Number(
    process.env.PAYMENT_RESERVATION_GRACE_MINUTES ?? "10"
);

if (
    !Number.isInteger(paymentReservationGraceMinutes) ||
    paymentReservationGraceMinutes < 1
) {
    throw new Error(
        "PAYMENT_RESERVATION_GRACE_MINUTES must be a positive integer."
    );
}

const reservationMaxMinutes = Number(
    process.env.RESERVATION_MAX_MINUTES ?? "30"
);

if (
    !Number.isInteger(reservationMaxMinutes) ||
    reservationMaxMinutes < reservationMinutes
) {
    throw new Error(
        "RESERVATION_MAX_MINUTES must be an integer greater than or equal to RESERVATION_MINUTES."
    );
}

if (paymentReservationGraceMinutes > reservationMaxMinutes) {
    throw new Error(
        "PAYMENT_RESERVATION_GRACE_MINUTES cannot exceed RESERVATION_MAX_MINUTES."
    );
}

const reservationCleanupIntervalSeconds = Number(
    process.env.RESERVATION_CLEANUP_INTERVAL_SECONDS ?? "30"
);

if (
    !Number.isInteger(reservationCleanupIntervalSeconds) ||
    reservationCleanupIntervalSeconds < 5
) {
    throw new Error(
        "RESERVATION_CLEANUP_INTERVAL_SECONDS must be an integer of at least 5."
    );
}

const reservationCleanupBatchSize = Number(
    process.env.RESERVATION_CLEANUP_BATCH_SIZE ?? "100"
);

if (
    !Number.isInteger(reservationCleanupBatchSize) ||
    reservationCleanupBatchSize < 1 ||
    reservationCleanupBatchSize > 1000
) {
    throw new Error(
        "RESERVATION_CLEANUP_BATCH_SIZE must be between 1 and 1000."
    );
}

export const env = {
    NODE_ENV: nodeEnv,
    PORT: port,

    CLIENT_ORIGIN: required("CLIENT_ORIGIN"),
    API_PUBLIC_URL: required("API_PUBLIC_URL"),

    DB_HOST: required("DB_HOST"),
    DB_PORT: dbPort,
    DB_USER: required("DB_USER"),
    DB_PASSWORD: process.env.DB_PASSWORD ?? "",
    DB_NAME: required("DB_NAME"),

    JWT_SECRET: jwtSecret,
    DATA_ENCRYPTION_KEY: dataEncryptionKey,

    PAYMENT_PROVIDER: paymentProvider,
    PAYMENT_WEBHOOK_SECRET: paymentWebhookSecret,

    OTP_STORE_NAME: otpStoreName,
    OTP_SHARED_SECRET: otpSharedSecret,
    OTP_FORM_URL: otpFormUrl,
    OTP_TIMEZONE: otpTimezone,
    OTP_API_BASE_URL: otpApiBaseUrl,
    OTP_API_KEY: otpApiKey,
    OTP_API_SECRET: otpApiSecret,
    OTP_STORE_ID: otpStoreId,
    OTP_REFUND_MODE: otpRefundMode,

    TERMS_VERSION: required("TERMS_VERSION"),

    EMAIL_PROVIDER: emailProvider,
    RESEND_API_KEY: resendApiKey,
    EMAIL_FROM: emailFrom,
    EMAIL_REPLY_TO: emailReplyTo,

    FISCAL_PROVIDER: fiscalProvider,
    FISCAL_SHIPPING_TAX_LABEL: fiscalShippingTaxLabel,

    STORAGE_PROVIDER: storageProvider,
    S3_ENDPOINT: s3Endpoint,
    S3_REGION: s3Region,
    S3_BUCKET: s3Bucket,
    S3_ACCESS_KEY_ID: s3AccessKeyId,
    S3_SECRET_ACCESS_KEY: s3SecretAccessKey,
    S3_PUBLIC_BASE_URL: s3PublicBaseUrl,
    S3_FORCE_PATH_STYLE: s3ForcePathStyle,
    PRODUCT_IMAGE_MAX_BYTES: productImageMaxBytes,
    PRODUCT_IMAGE_MAX_COUNT: productImageMaxCount,
    PRODUCT_IMAGE_UPLOAD_EXPIRES_SECONDS: productImageUploadExpiresSeconds,

    LOW_STOCK_THRESHOLD: lowStockThreshold,
    RESERVATION_MINUTES: reservationMinutes,
    PAYMENT_RESERVATION_GRACE_MINUTES: paymentReservationGraceMinutes,
    RESERVATION_MAX_MINUTES: reservationMaxMinutes,
    RESERVATION_CLEANUP_INTERVAL_SECONDS: reservationCleanupIntervalSeconds,
    RESERVATION_CLEANUP_BATCH_SIZE: reservationCleanupBatchSize
} as const;

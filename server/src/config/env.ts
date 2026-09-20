import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
    const value = process.env[name]?.trim();

    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
}

function optional(
    name: string,
    fallback: string
): string {
    return process.env[name]?.trim() || fallback;
}

function optionalNullable(name: string): string | null {
    const value = process.env[name]?.trim();
    return value || null;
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

const paymentWebhookSecret = optionalNullable(
    "PAYMENT_WEBHOOK_SECRET"
);

const otpStoreName = optionalNullable("OTP_STORE_NAME");
const otpSharedSecret = optionalNullable("OTP_SHARED_SECRET");
const otpFormUrl = optionalNullable("OTP_FORM_URL");
const otpTimezone = optional("OTP_TIMEZONE", "Europe/Belgrade");

if (paymentProvider !== "mock" && paymentProvider !== "otp") {
    throw new Error(
        "PAYMENT_PROVIDER must currently be either 'mock' or 'otp'."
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

const lowStockThreshold = Number(
    process.env.LOW_STOCK_THRESHOLD ?? "5"
);

if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    throw new Error("LOW_STOCK_THRESHOLD must be a non-negative integer.");
}

const reservationMinutes = Number(
    process.env.RESERVATION_MINUTES ?? "15"
);

if (!Number.isInteger(reservationMinutes) || reservationMinutes < 1) {
    throw new Error("RESERVATION_MINUTES must be a positive integer.");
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

    TERMS_VERSION: required("TERMS_VERSION"),

    EMAIL_PROVIDER: emailProvider,
    FISCAL_PROVIDER: fiscalProvider,
    STORAGE_PROVIDER: storageProvider,

    LOW_STOCK_THRESHOLD: lowStockThreshold,
    RESERVATION_MINUTES: reservationMinutes
} as const;

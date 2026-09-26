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

function integerEnv(
    name: string,
    fallback: number,
    min: number,
    max: number
): number {
    const value = Number(process.env[name] ?? String(fallback));

    if (!Number.isInteger(value) || value < min || value > max) {
        throw new Error(`${name} must be an integer between ${min} and ${max}.`);
    }

    return value;
}

function assertHttpUrl(
    name: string,
    raw: string,
    productionHttps: boolean
): void {
    try {
        const parsed = new URL(raw);

        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            throw new Error();
        }

        if (productionHttps && parsed.protocol !== "https:") {
            throw new Error();
        }
    } catch {
        throw new Error(
            `${name} must be a valid ${productionHttps ? "HTTPS" : "HTTP/HTTPS"} URL.`
        );
    }
}


function assertEmailAddress(name: string, raw: string): void {
    if (
        raw.length > 320 ||
        /[\r\n]/.test(raw) ||
        !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(raw)
    ) {
        throw new Error(`${name} must be a valid email address.`);
    }
}

function assertEmailIdentity(name: string, raw: string): void {
    if (raw.length > 320 || /[\r\n]/.test(raw)) {
        throw new Error(`${name} must be a valid sender identity.`);
    }

    const trimmed = raw.trim();
    const angleMatch = trimmed.match(/^([^<>]*)<([^<>]+)>$/);
    const address = angleMatch ? angleMatch[2].trim() : trimmed;

    assertEmailAddress(name, address);
}

function looksLikePlaceholder(value: string): boolean {
    const normalized = value.trim().toLowerCase();
    const compact = normalized.replace(/[^a-z0-9]/g, "");

    return (
        normalized.includes("replace-with") ||
        normalized.includes("generate") ||
        normalized.includes("change-me") ||
        normalized.includes("changeme") ||
        normalized.includes("your-secret") ||
        normalized.includes("your_secret") ||
        normalized.includes("example-secret") ||
        compact === "password" ||
        compact === "secret" ||
        compact === "123456" ||
        compact === "12345678" ||
        /^0+$/.test(compact) ||
        /^a+$/.test(compact)
    );
}

const nodeEnv = optional("NODE_ENV", "development").toLowerCase();

const showcaseMode = optionalBoolean("SHOWCASE_MODE", false);

if (!["development", "test", "production"].includes(nodeEnv)) {
    throw new Error("NODE_ENV must be development, test or production.");
}

const port = integerEnv("PORT", 5000, 1, 65535);

const clientOrigin = required("CLIENT_ORIGIN");
const apiPublicUrl = required("API_PUBLIC_URL");
assertHttpUrl("CLIENT_ORIGIN", clientOrigin, nodeEnv === "production");
assertHttpUrl("API_PUBLIC_URL", apiPublicUrl, nodeEnv === "production");

try {
    const originUrl = new URL(clientOrigin);

    if (
        originUrl.pathname !== "/" ||
        originUrl.search ||
        originUrl.hash ||
        originUrl.username ||
        originUrl.password
    ) {
        throw new Error();
    }
} catch {
    throw new Error("CLIENT_ORIGIN must be a URL origin without a path, query or credentials.");
}

const jwtSecret = required("JWT_SECRET");

if (
    Buffer.byteLength(jwtSecret, "utf8") < 48 ||
    new Set(jwtSecret).size < 12 ||
    looksLikePlaceholder(jwtSecret)
) {
    throw new Error(
        "JWT_SECRET must be a generated random secret with at least 48 bytes and must not be a placeholder."
    );
}

const dataEncryptionKey = required("DATA_ENCRYPTION_KEY");

if (
    !/^[a-fA-F0-9]{64}$/.test(dataEncryptionKey) ||
    /^([a-fA-F0-9])\1{63}$/.test(dataEncryptionKey) ||
    new Set(dataEncryptionKey.toLowerCase()).size < 8 ||
    looksLikePlaceholder(dataEncryptionKey)
) {
    throw new Error(
        "DATA_ENCRYPTION_KEY must be a generated 32-byte key encoded as exactly 64 hexadecimal characters."
    );
}

const dbPort = integerEnv("DB_PORT", 3306, 1, 65535);
const dbUser = required("DB_USER");
const dbPassword = process.env.DB_PASSWORD ?? "";
const dbConnectionLimit = integerEnv("DB_CONNECTION_LIMIT", 10, 1, 50);
const dbQueueLimit = integerEnv("DB_QUEUE_LIMIT", 100, 1, 2000);
const dbSslMode = optional(
    "DB_SSL_MODE",
    nodeEnv === "production" ? "required" : "disabled"
).toLowerCase();

if (!['disabled', 'required'].includes(dbSslMode)) {
    throw new Error("DB_SSL_MODE must be either 'disabled' or 'required'.");
}

if (nodeEnv === "production") {
    if (dbUser.trim().toLowerCase() === "root") {
        throw new Error("DB_USER must not be root in production.");
    }

    if (dbPassword.trim().length < 16 || looksLikePlaceholder(dbPassword)) {
        throw new Error(
            "DB_PASSWORD must be a non-placeholder password of at least 16 characters in production."
        );
    }
}

const paymentProvider = optional("PAYMENT_PROVIDER", "mock").toLowerCase();
const cardPaymentsEnabled = optionalBoolean("CARD_PAYMENTS_ENABLED", false);
const emailProvider = optional("EMAIL_PROVIDER", "console").toLowerCase();
const fiscalProvider = optional("FISCAL_PROVIDER", "mock").toLowerCase();
const fiscalCodSaleTrigger = optional("FISCAL_COD_SALE_TRIGGER", "delivered").toLowerCase();
const storageProvider = optional("STORAGE_PROVIDER", nodeEnv === "development" ? "local" : "disabled").toLowerCase();
const shippingProvider = optional("SHIPPING_PROVIDER", "manual").toLowerCase();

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
const adminOrderNotificationEmail = optionalNullable("ADMIN_ORDER_NOTIFICATION_EMAIL");
const contactNotificationEmail = optionalNullable("CONTACT_NOTIFICATION_EMAIL")
    ?? adminOrderNotificationEmail ?? emailReplyTo;
const contactRateLimitMax = integerEnv("CONTACT_RATE_LIMIT_MAX", 5, 1, 100);

const fiscalShippingTaxLabel = optionalNullable("FISCAL_SHIPPING_TAX_LABEL");
const fiscalVsdcBaseUrl = optionalNullable("FISCAL_VSDC_BASE_URL");
const fiscalVsdcPfxPath = optionalNullable("FISCAL_VSDC_PFX_PATH");
const fiscalVsdcPfxPassword = optionalNullable("FISCAL_VSDC_PFX_PASSWORD");
const fiscalVsdcPac = optionalNullable("FISCAL_VSDC_PAC");
const fiscalCashierId = optionalNullable("FISCAL_CASHIER_ID");
const fiscalPosNumber = optionalNullable("FISCAL_POS_NUMBER");
const fiscalVsdcTimeoutMs = integerEnv(
    "FISCAL_VSDC_TIMEOUT_MS",
    15_000,
    3_000,
    60_000
);

const localStorageDir = optional("LOCAL_STORAGE_DIR", "./storage");

const s3Endpoint = optionalNullable("S3_ENDPOINT");
const s3Region = optional("S3_REGION", "auto");
const s3Bucket = optionalNullable("S3_BUCKET");
const s3AccessKeyId = optionalNullable("S3_ACCESS_KEY_ID");
const s3SecretAccessKey = optionalNullable("S3_SECRET_ACCESS_KEY");
const s3PublicBaseUrl = optionalNullable("S3_PUBLIC_BASE_URL");
const s3ForcePathStyle = optionalBoolean("S3_FORCE_PATH_STYLE", false);

const productImageMaxBytes = integerEnv(
    "PRODUCT_IMAGE_MAX_BYTES",
    8 * 1024 * 1024,
    1024,
    25 * 1024 * 1024
);
const productImageMaxCount = integerEnv("PRODUCT_IMAGE_MAX_COUNT", 10, 1, 20);
const productImageUploadExpiresSeconds = integerEnv(
    "PRODUCT_IMAGE_UPLOAD_EXPIRES_SECONDS",
    600,
    60,
    3600
);
const productImageMaxWidth = integerEnv("PRODUCT_IMAGE_MAX_WIDTH", 5000, 320, 12000);
const productImageMaxHeight = integerEnv("PRODUCT_IMAGE_MAX_HEIGHT", 5000, 320, 12000);
const productImageMaxPixels = integerEnv(
    "PRODUCT_IMAGE_MAX_PIXELS",
    20_000_000,
    1_000_000,
    80_000_000
);
const productImageWebpQuality = integerEnv("PRODUCT_IMAGE_WEBP_QUALITY", 85, 60, 95);

if (paymentProvider !== "mock" && paymentProvider !== "otp") {
    throw new Error("PAYMENT_PROVIDER must currently be either 'mock' or 'otp'.");
}

if (emailProvider !== "console" && emailProvider !== "resend") {
    throw new Error("EMAIL_PROVIDER must currently be either 'console' or 'resend'.");
}

if (fiscalProvider !== "mock" && fiscalProvider !== "taxcore-vsdc") {
    throw new Error(
        "FISCAL_PROVIDER must be either 'mock' or 'taxcore-vsdc'."
    );
}

if (
    fiscalCodSaleTrigger !== "dispatch" &&
    fiscalCodSaleTrigger !== "delivered"
) {
    throw new Error(
        "FISCAL_COD_SALE_TRIGGER must be either 'dispatch' or 'delivered'."
    );
}

if (nodeEnv === "production" && fiscalCodSaleTrigger === "dispatch") {
    throw new Error(
        "FISCAL_COD_SALE_TRIGGER=dispatch is not production-safe until the returned/unpaid shipment fiscal-correction flow is implemented. Use 'delivered'."
    );
}

if (!["disabled", "local", "s3"].includes(storageProvider)) {
    throw new Error("STORAGE_PROVIDER must be 'disabled', 'local' or 's3'.");
}

if (shippingProvider !== "manual") {
    throw new Error(
        "SHIPPING_PROVIDER currently supports only 'manual' until a real courier API is configured."
    );
}

if (cardPaymentsEnabled && paymentProvider === "mock") {
    if (!paymentWebhookSecret || paymentWebhookSecret.length < 32 || looksLikePlaceholder(paymentWebhookSecret)) {
        throw new Error(
            "PAYMENT_WEBHOOK_SECRET must be a generated random secret of at least 32 characters when PAYMENT_PROVIDER=mock."
        );
    }
}

if (cardPaymentsEnabled && paymentProvider === "otp") {
    if (!otpStoreName || !otpSharedSecret || !otpFormUrl) {
        throw new Error(
            "OTP_STORE_NAME, OTP_SHARED_SECRET and OTP_FORM_URL are required when PAYMENT_PROVIDER=otp."
        );
    }

    if (looksLikePlaceholder(otpSharedSecret)) {
        throw new Error("OTP_SHARED_SECRET must not be a placeholder.");
    }

    assertHttpUrl("OTP_FORM_URL", otpFormUrl, true);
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

    if (looksLikePlaceholder(otpApiKey) || looksLikePlaceholder(otpApiSecret)) {
        throw new Error("OTP API credentials must not be placeholders.");
    }

    assertHttpUrl("OTP_API_BASE_URL", otpApiBaseUrl, true);
}

if (
    cardPaymentsEnabled &&
    paymentProvider === "otp" &&
    otpRefundMode === "api" &&
    (!otpApiBaseUrl || !otpApiKey || !otpApiSecret)
) {
    throw new Error(
        "OTP REST API credentials are required when OTP_REFUND_MODE=api."
    );
}

if (contactNotificationEmail) {
    assertEmailAddress("CONTACT_NOTIFICATION_EMAIL", contactNotificationEmail);
}

if (emailFrom) {
    assertEmailIdentity("EMAIL_FROM", emailFrom);
}

if (emailReplyTo) {
    assertEmailAddress("EMAIL_REPLY_TO", emailReplyTo);
}

if (adminOrderNotificationEmail) {
    assertEmailAddress(
        "ADMIN_ORDER_NOTIFICATION_EMAIL",
        adminOrderNotificationEmail
    );
}

if (emailProvider === "resend") {
    if (!resendApiKey || !emailFrom) {
        throw new Error(
            "RESEND_API_KEY and EMAIL_FROM are required when EMAIL_PROVIDER=resend."
        );
    }

    if (resendApiKey.length < 20 || looksLikePlaceholder(resendApiKey)) {
        throw new Error("RESEND_API_KEY does not look valid.");
    }
}

if (
    fiscalShippingTaxLabel &&
    !/^\S{1,10}$/u.test(fiscalShippingTaxLabel)
) {
    throw new Error(
        "FISCAL_SHIPPING_TAX_LABEL must be a non-whitespace tax label of at most 10 characters."
    );
}

if (fiscalProvider === "taxcore-vsdc") {
    if (
        !fiscalVsdcBaseUrl ||
        !fiscalVsdcPfxPath ||
        !fiscalVsdcPfxPassword ||
        !fiscalVsdcPac ||
        !fiscalCashierId ||
        !fiscalPosNumber ||
        !fiscalShippingTaxLabel
    ) {
        throw new Error(
            "FISCAL_VSDC_BASE_URL, FISCAL_VSDC_PFX_PATH, " +
            "FISCAL_VSDC_PFX_PASSWORD, FISCAL_VSDC_PAC, FISCAL_CASHIER_ID, " +
            "FISCAL_POS_NUMBER and FISCAL_SHIPPING_TAX_LABEL are required when " +
            "FISCAL_PROVIDER=taxcore-vsdc."
        );
    }

    assertHttpUrl("FISCAL_VSDC_BASE_URL", fiscalVsdcBaseUrl, true);

    if (!/^[A-Z0-9]{8}$/.test(fiscalVsdcPfxPassword)) {
        throw new Error(
            "FISCAL_VSDC_PFX_PASSWORD must be the 8-character uppercase alphanumeric PFX password issued/configured for the TaxCore certificate."
        );
    }

    if (!/^[A-Z0-9]{6}$/.test(fiscalVsdcPac)) {
        throw new Error(
            "FISCAL_VSDC_PAC must be the 6-character uppercase alphanumeric PAC for the TaxCore certificate."
        );
    }

    if (fiscalCashierId.length > 50 || /[\r\n]/.test(fiscalCashierId)) {
        throw new Error("FISCAL_CASHIER_ID must be at most 50 characters.");
    }

    if (fiscalPosNumber.length > 60 || /[\r\n]/.test(fiscalPosNumber)) {
        throw new Error("FISCAL_POS_NUMBER must be at most 60 characters.");
    }

    if (nodeEnv === "production" && /sandbox/i.test(fiscalVsdcBaseUrl)) {
        throw new Error(
            "Production must not use the TaxCore sandbox V-SDC URL."
        );
    }
}

if (storageProvider === "s3") {
    if (!s3Bucket || !s3AccessKeyId || !s3SecretAccessKey || !s3PublicBaseUrl) {
        throw new Error(
            "S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and S3_PUBLIC_BASE_URL are required when STORAGE_PROVIDER=s3."
        );
    }

    if (looksLikePlaceholder(s3AccessKeyId) || looksLikePlaceholder(s3SecretAccessKey)) {
        throw new Error("S3 credentials must not be placeholders.");
    }

    if (s3Endpoint) {
        assertHttpUrl("S3_ENDPOINT", s3Endpoint, nodeEnv === "production");
    }

    assertHttpUrl("S3_PUBLIC_BASE_URL", s3PublicBaseUrl, nodeEnv === "production");
}

if (nodeEnv === "production") {
    if (cardPaymentsEnabled && paymentProvider === "mock") {
        throw new Error("Mock payment provider is forbidden when card payments are enabled in production.");
    }

    if (emailProvider === "console" && !showcaseMode) {
        throw new Error("Console email provider is forbidden in production unless SHOWCASE_MODE=true.");
    }

    if (!adminOrderNotificationEmail && !showcaseMode) {
        throw new Error("ADMIN_ORDER_NOTIFICATION_EMAIL is required in production unless SHOWCASE_MODE=true.");
    }

    if (fiscalProvider === "mock" && !showcaseMode) {
        throw new Error("Mock fiscal provider is forbidden in production unless SHOWCASE_MODE=true.");
    }

    if (storageProvider === "disabled" && !showcaseMode) {
        throw new Error("Storage provider must be configured in production unless SHOWCASE_MODE=true.");
    }
}

const lowStockThreshold = integerEnv("LOW_STOCK_THRESHOLD", 5, 0, 1_000_000);
const reservationMinutes = integerEnv("RESERVATION_MINUTES", 15, 1, 1440);
const paymentReservationGraceMinutes = integerEnv(
    "PAYMENT_RESERVATION_GRACE_MINUTES",
    10,
    1,
    1440
);
const reservationMaxMinutes = integerEnv("RESERVATION_MAX_MINUTES", 30, 1, 2880);

if (reservationMaxMinutes < reservationMinutes) {
    throw new Error(
        "RESERVATION_MAX_MINUTES must be greater than or equal to RESERVATION_MINUTES."
    );
}

if (paymentReservationGraceMinutes > reservationMaxMinutes) {
    throw new Error(
        "PAYMENT_RESERVATION_GRACE_MINUTES cannot exceed RESERVATION_MAX_MINUTES."
    );
}

const reservationCleanupIntervalSeconds = integerEnv(
    "RESERVATION_CLEANUP_INTERVAL_SECONDS",
    30,
    5,
    3600
);
const reservationCleanupBatchSize = integerEnv(
    "RESERVATION_CLEANUP_BATCH_SIZE",
    100,
    1,
    1000
);
const codConfirmationMinutes = integerEnv("COD_CONFIRMATION_MINUTES", 1440, 5, 10080);
const maxActiveCodOrders = integerEnv("MAX_ACTIVE_COD_ORDERS", 3, 1, 20);
const maxActiveCardReservations = integerEnv("MAX_ACTIVE_CARD_RESERVATIONS", 3, 1, 20);

const globalRateLimitWindowMs = integerEnv("GLOBAL_RATE_LIMIT_WINDOW_MS", 60_000, 1000, 3_600_000);
const globalRateLimitMax = integerEnv("GLOBAL_RATE_LIMIT_MAX", 300, 10, 10000);
const authRateLimitMax = integerEnv("AUTH_RATE_LIMIT_MAX", 30, 3, 1000);
const authAccountRateLimitMax = integerEnv("AUTH_ACCOUNT_RATE_LIMIT_MAX", 10, 2, 500);
const checkoutRateLimitMax = integerEnv("CHECKOUT_RATE_LIMIT_MAX", 12, 1, 1000);
const searchRateLimitMax = integerEnv("SEARCH_RATE_LIMIT_MAX", 120, 10, 5000);
const rateLimitMaxBuckets = integerEnv("RATE_LIMIT_MAX_BUCKETS", 20_000, 100, 200_000);
const reconciliationAlertIntervalSeconds = integerEnv(
    "RECONCILIATION_ALERT_INTERVAL_SECONDS",
    60,
    15,
    3600
);

export const env = {
    NODE_ENV: nodeEnv,
    SHOWCASE_MODE: showcaseMode,
    PORT: port,

    CLIENT_ORIGIN: clientOrigin,
    API_PUBLIC_URL: apiPublicUrl,

    DB_HOST: required("DB_HOST"),
    DB_PORT: dbPort,
    DB_USER: dbUser,
    DB_PASSWORD: dbPassword,
    DB_NAME: required("DB_NAME"),
    DB_CONNECTION_LIMIT: dbConnectionLimit,
    DB_QUEUE_LIMIT: dbQueueLimit,
    DB_SSL_MODE: dbSslMode as "disabled" | "required",

    JWT_SECRET: jwtSecret,
    DATA_ENCRYPTION_KEY: dataEncryptionKey,

    PAYMENT_PROVIDER: paymentProvider,
    CARD_PAYMENTS_ENABLED: cardPaymentsEnabled,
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
    ADMIN_ORDER_NOTIFICATION_EMAIL: adminOrderNotificationEmail,
    CONTACT_NOTIFICATION_EMAIL: contactNotificationEmail,
    CONTACT_RATE_LIMIT_MAX: contactRateLimitMax,

    FISCAL_PROVIDER: fiscalProvider,
    FISCAL_COD_SALE_TRIGGER: fiscalCodSaleTrigger as "dispatch" | "delivered",
    FISCAL_SHIPPING_TAX_LABEL: fiscalShippingTaxLabel,
    FISCAL_VSDC_BASE_URL: fiscalVsdcBaseUrl,
    FISCAL_VSDC_PFX_PATH: fiscalVsdcPfxPath,
    FISCAL_VSDC_PFX_PASSWORD: fiscalVsdcPfxPassword,
    FISCAL_VSDC_PAC: fiscalVsdcPac,
    FISCAL_CASHIER_ID: fiscalCashierId,
    FISCAL_POS_NUMBER: fiscalPosNumber,
    FISCAL_VSDC_TIMEOUT_MS: fiscalVsdcTimeoutMs,

    SHIPPING_PROVIDER: shippingProvider,

    STORAGE_PROVIDER: storageProvider,
    LOCAL_STORAGE_DIR: localStorageDir,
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
    PRODUCT_IMAGE_MAX_WIDTH: productImageMaxWidth,
    PRODUCT_IMAGE_MAX_HEIGHT: productImageMaxHeight,
    PRODUCT_IMAGE_MAX_PIXELS: productImageMaxPixels,
    PRODUCT_IMAGE_WEBP_QUALITY: productImageWebpQuality,

    LOW_STOCK_THRESHOLD: lowStockThreshold,
    RESERVATION_MINUTES: reservationMinutes,
    PAYMENT_RESERVATION_GRACE_MINUTES: paymentReservationGraceMinutes,
    RESERVATION_MAX_MINUTES: reservationMaxMinutes,
    RESERVATION_CLEANUP_INTERVAL_SECONDS: reservationCleanupIntervalSeconds,
    RESERVATION_CLEANUP_BATCH_SIZE: reservationCleanupBatchSize,
    COD_CONFIRMATION_MINUTES: codConfirmationMinutes,
    MAX_ACTIVE_COD_ORDERS: maxActiveCodOrders,
    MAX_ACTIVE_CARD_RESERVATIONS: maxActiveCardReservations,

    GLOBAL_RATE_LIMIT_WINDOW_MS: globalRateLimitWindowMs,
    GLOBAL_RATE_LIMIT_MAX: globalRateLimitMax,
    AUTH_RATE_LIMIT_MAX: authRateLimitMax,
    AUTH_ACCOUNT_RATE_LIMIT_MAX: authAccountRateLimitMax,
    CHECKOUT_RATE_LIMIT_MAX: checkoutRateLimitMax,
    SEARCH_RATE_LIMIT_MAX: searchRateLimitMax,
    RATE_LIMIT_MAX_BUCKETS: rateLimitMaxBuckets,

    RECONCILIATION_ALERT_INTERVAL_SECONDS: reconciliationAlertIntervalSeconds
} as const;

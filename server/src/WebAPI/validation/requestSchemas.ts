import { Request } from "express";
import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../../Domain/enums/OrderStatus";
import {
    RefundOperation,
    RefundStatus
} from "../../Domain/enums/PaymentLifecycle";
import { ShipmentStatus } from "../../Domain/enums/Shipping";
import { UserRole } from "../../Domain/enums/UserRole";
import {
    RequestValidator,
    ValidationIssue,
    ValidationLocation
} from "../../Middleware/validateRequest";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9._:-]{16,100}$/;
const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,79}$/;
const MONEY_PATTERN = /^\d{1,10}([.,]\d{1,2})?$/;
const FISCAL_LABEL_PATTERN = /^\S{1,10}$/u;
const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;
const PHONE_PATTERN = /^[0-9+()\-./\s]{6,30}$/;
const TOTP_PATTERN = /^\d{6}$/;
const RECOVERY_CODE_PATTERN = /^[A-Fa-f0-9]{12}$/;
const MOCK_PAYMENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,180}$/;

function optionalProductSubcategories(body: Record<string, unknown>, issues: ValidationIssue[]): void {
    if (body.subcategories === undefined) return;
    if (!Array.isArray(body.subcategories) || body.subcategories.length > 30) {
        issues.push(issue("body", "subcategories", "Expected at most 30 subcategories.")); return;
    }
    for (const [index, value] of body.subcategories.entries()) {
        if (!isRecord(value) || Object.keys(value).some(key => !["category", "name"].includes(key))
            || typeof value.category !== "string" || !value.category.trim() || value.category.length > 80
            || typeof value.name !== "string" || !value.name.trim() || value.name.length > 80) {
            issues.push(issue("body", `subcategories.${index}`, "Expected a category and subcategory name, up to 80 characters each."));
        }
    }
}

function issue(
    location: ValidationLocation,
    path: string,
    message: string
): ValidationIssue {
    return { location, path, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function bodyObject(
    req: Request,
    issues: ValidationIssue[]
): Record<string, unknown> | null {
    if (!isRecord(req.body)) {
        issues.push(issue("body", "", "Request body must be a JSON object."));
        return null;
    }

    return req.body;
}

function rejectUnknownKeys(
    location: ValidationLocation,
    value: Record<string, unknown>,
    allowedKeys: readonly string[],
    issues: ValidationIssue[]
): void {
    const allowed = new Set(allowedKeys);

    for (const key of Object.keys(value)) {
        if (!allowed.has(key)) {
            issues.push(
                issue(
                    location,
                    key,
                    "Unknown field is not allowed."
                )
            );
        }
    }
}

function requiredString(
    location: ValidationLocation,
    object: Record<string, unknown>,
    key: string,
    issues: ValidationIssue[],
    options: {
        min?: number;
        max?: number;
        pattern?: RegExp;
        allowed?: readonly string[];
        trim?: boolean;
    } = {}
): string | null {
    const value = object[key];

    if (typeof value !== "string") {
        issues.push(issue(location, key, "Must be a string."));
        return null;
    }

    const normalized = options.trim === false
        ? value
        : value.trim();

    if (options.min !== undefined && normalized.length < options.min) {
        issues.push(
            issue(location, key, `Must contain at least ${options.min} characters.`)
        );
    }

    if (options.max !== undefined && normalized.length > options.max) {
        issues.push(
            issue(location, key, `Must contain at most ${options.max} characters.`)
        );
    }

    if (options.pattern && !options.pattern.test(normalized)) {
        issues.push(issue(location, key, "Invalid format."));
    }

    if (options.allowed && !options.allowed.includes(normalized)) {
        issues.push(issue(location, key, "Invalid value."));
    }

    return normalized;
}

function optionalString(
    location: ValidationLocation,
    object: Record<string, unknown>,
    key: string,
    issues: ValidationIssue[],
    options: {
        max?: number;
        min?: number;
        pattern?: RegExp;
        nullable?: boolean;
        allowed?: readonly string[];
    } = {}
): string | null | undefined {
    const value = object[key];

    if (value === undefined) {
        return undefined;
    }

    if (value === null && options.nullable) {
        return null;
    }

    if (typeof value !== "string") {
        issues.push(issue(location, key, "Must be a string."));
        return undefined;
    }

    const normalized = value.trim();

    if (options.min !== undefined && normalized.length < options.min) {
        issues.push(
            issue(location, key, `Must contain at least ${options.min} characters.`)
        );
    }

    if (options.max !== undefined && normalized.length > options.max) {
        issues.push(
            issue(location, key, `Must contain at most ${options.max} characters.`)
        );
    }

    if (options.pattern && normalized && !options.pattern.test(normalized)) {
        issues.push(issue(location, key, "Invalid format."));
    }

    if (options.allowed && !options.allowed.includes(normalized)) {
        issues.push(issue(location, key, "Invalid value."));
    }

    return normalized;
}


function optionalStringArray(
    location: ValidationLocation,
    object: Record<string, unknown>,
    key: string,
    issues: ValidationIssue[],
    options: { minItems?: number; maxItems?: number; maxLength?: number } = {}
): string[] | undefined {
    const value = object[key];
    if (value === undefined) return undefined;
    if (!Array.isArray(value)) {
        issues.push(issue(location, key, "Must be an array."));
        return undefined;
    }
    if (options.minItems !== undefined && value.length < options.minItems) {
        issues.push(issue(location, key, `Must contain at least ${options.minItems} items.`));
    }
    if (options.maxItems !== undefined && value.length > options.maxItems) {
        issues.push(issue(location, key, `Must contain at most ${options.maxItems} items.`));
    }
    const result: string[] = [];
    value.forEach((item, index) => {
        if (typeof item !== "string" || !item.trim()) {
            issues.push(issue(location, `${key}.${index}`, "Must be a non-empty string."));
            return;
        }
        const normalized = item.trim();
        if (options.maxLength !== undefined && normalized.length > options.maxLength) {
            issues.push(issue(location, `${key}.${index}`, `Must contain at most ${options.maxLength} characters.`));
        }
        result.push(normalized);
    });
    return result;
}

function requiredBoolean(
    location: ValidationLocation,
    object: Record<string, unknown>,
    key: string,
    issues: ValidationIssue[]
): boolean | null {
    const value = object[key];

    if (typeof value !== "boolean") {
        issues.push(issue(location, key, "Must be a boolean."));
        return null;
    }

    return value;
}

function optionalBoolean(
    location: ValidationLocation,
    object: Record<string, unknown>,
    key: string,
    issues: ValidationIssue[]
): boolean | undefined {
    const value = object[key];

    if (value === undefined) {
        return undefined;
    }

    if (typeof value !== "boolean") {
        issues.push(issue(location, key, "Must be a boolean."));
        return undefined;
    }

    return value;
}

function requiredInteger(
    location: ValidationLocation,
    object: Record<string, unknown>,
    key: string,
    issues: ValidationIssue[],
    min: number,
    max: number
): number | null {
    const value = object[key];

    if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < min ||
        value > max
    ) {
        issues.push(
            issue(
                location,
                key,
                `Must be an integer between ${min} and ${max}.`
            )
        );
        return null;
    }

    return value;
}

function optionalInteger(
    location: ValidationLocation,
    object: Record<string, unknown>,
    key: string,
    issues: ValidationIssue[],
    min: number,
    max: number
): number | undefined {
    const value = object[key];

    if (value === undefined) {
        return undefined;
    }

    if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < min ||
        value > max
    ) {
        issues.push(
            issue(
                location,
                key,
                `Must be an integer between ${min} and ${max}.`
            )
        );
        return undefined;
    }

    return value;
}

function positiveRouteId(
    req: Request,
    key: string,
    issues: ValidationIssue[]
): void {
    const value = req.params[key];

    if (
        typeof value !== "string" ||
        !/^[1-9]\d*$/.test(value)
    ) {
        issues.push(issue("params", key, "Must be a positive integer."));
    }
}

function paginationQuery(
    req: Request,
    issues: ValidationIssue[],
    defaultPageSize: number
): void {
    const allowed = new Set(["page", "pageSize"]);

    for (const key of Object.keys(req.query)) {
        if (!allowed.has(key)) {
            issues.push(issue("query", key, "Unknown query parameter."));
        }
    }

    for (const [key, fallback, max] of [
        ["page", 1, 1_000_000],
        ["pageSize", defaultPageSize, 100]
    ] as const) {
        const raw = req.query[key];

        if (raw === undefined) {
            void fallback;
            continue;
        }

        if (
            typeof raw !== "string" ||
            !/^\d+$/.test(raw)
        ) {
            issues.push(issue("query", key, "Must be a positive integer."));
            continue;
        }

        const value = Number(raw);

        if (!Number.isInteger(value) || value < 1 || value > max) {
            issues.push(
                issue(
                    "query",
                    key,
                    `Must be between 1 and ${max}.`
                )
            );
        }
    }
}

function validateIdempotencyHeader(
    req: Request,
    issues: ValidationIssue[]
): void {
    const value = req.headers["idempotency-key"];

    if (
        typeof value !== "string" ||
        !IDEMPOTENCY_PATTERN.test(value.trim())
    ) {
        issues.push(
            issue(
                "headers",
                "idempotency-key",
                "Must contain 16 to 100 safe characters."
            )
        );
    }
}

function oneOfSecondFactor(
    body: Record<string, unknown>,
    issues: ValidationIssue[]
): void {
    const code = body.code;
    const recoveryCode = body.recoveryCode;

    if (code === undefined && recoveryCode === undefined) {
        issues.push(
            issue(
                "body",
                "code",
                "MFA code or recovery code is required."
            )
        );
        return;
    }

    if (
        code !== undefined &&
        (typeof code !== "string" || !TOTP_PATTERN.test(code.trim()))
    ) {
        issues.push(issue("body", "code", "Must be a 6-digit MFA code."));
    }

    if (
        recoveryCode !== undefined &&
        (
            typeof recoveryCode !== "string" ||
            !RECOVERY_CODE_PATTERN.test(recoveryCode.trim())
        )
    ) {
        issues.push(
            issue(
                "body",
                "recoveryCode",
                "Invalid recovery code format."
            )
        );
    }
}

export const validateRegisterRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["name", "lastname", "username", "email", "password", "avatarUrl"],
        issues
    );

    requiredString("body", body, "name", issues, { min: 1, max: 60 });
    requiredString("body", body, "lastname", issues, { min: 1, max: 60 });
    requiredString("body", body, "username", issues, { min: 3, max: 40 });
    requiredString("body", body, "email", issues, {
        min: 3,
        max: 120,
        pattern: EMAIL_PATTERN
    });
    requiredString("body", body, "password", issues, {
        min: 12,
        max: 128,
        trim: false
    });

    const avatarUrl = optionalString(
        "body",
        body,
        "avatarUrl",
        issues,
        { max: 500, nullable: true }
    );

    if (avatarUrl) {
        try {
            const url = new URL(avatarUrl);
            if (url.protocol !== "https:" && url.protocol !== "http:") {
                throw new Error("unsupported protocol");
            }
        } catch {
            issues.push(issue("body", "avatarUrl", "Must be a valid HTTP(S) URL."));
        }
    }

    return issues;
};

export const validateLoginRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["email", "password", "mfaCode", "recoveryCode", "emailCode"],
        issues
    );

    requiredString("body", body, "email", issues, {
        min: 3,
        max: 120,
        pattern: EMAIL_PATTERN
    });
    requiredString("body", body, "password", issues, {
        min: 1,
        max: 128,
        trim: false
    });

    optionalString("body", body, "mfaCode", issues, {
        pattern: TOTP_PATTERN
    });
    optionalString("body", body, "recoveryCode", issues, {
        pattern: RECOVERY_CODE_PATTERN
    });
    optionalString("body", body, "emailCode", issues, {
        pattern: TOTP_PATTERN
    });

    return issues;
};

export const validateTokenBodyRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys("body", body, ["token"], issues);
    requiredString("body", body, "token", issues, { min: 20, max: 500 });

    return issues;
};

export const validateEmailBodyRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys("body", body, ["email"], issues);
    requiredString("body", body, "email", issues, {
        min: 3,
        max: 120,
        pattern: EMAIL_PATTERN
    });

    return issues;
};

export const validateResetPasswordRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys("body", body, ["token", "password"], issues);
    requiredString("body", body, "token", issues, { min: 20, max: 500 });
    requiredString("body", body, "password", issues, {
        min: 12,
        max: 128,
        trim: false
    });

    return issues;
};

export const validatePasswordOnlyRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys("body", body, ["password"], issues);
    requiredString("body", body, "password", issues, {
        min: 1,
        max: 128,
        trim: false
    });

    return issues;
};

export const validateMfaConfirmRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys("body", body, ["code"], issues);
    requiredString("body", body, "code", issues, {
        pattern: TOTP_PATTERN
    });

    return issues;
};

export const validateMfaProtectedRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["password", "code", "recoveryCode"],
        issues
    );
    requiredString("body", body, "password", issues, {
        min: 1,
        max: 128,
        trim: false
    });
    oneOfSecondFactor(body, issues);

    return issues;
};

export const validatePagination30Request: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    paginationQuery(req, issues, 30);
    return issues;
};

export const validatePagination50Request: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    paginationQuery(req, issues, 50);
    return issues;
};

export const validateProductSearchRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    for (const key of Object.keys(req.query)) {
        if (key !== "q") {
            issues.push(issue("query", key, "Unknown query parameter."));
        }
    }

    const q = req.query.q;

    if (typeof q !== "string" || q.trim().length < 1 || q.trim().length > 100) {
        issues.push(
            issue("query", "q", "Search query must contain 1 to 100 characters.")
        );
    }

    return issues;
};

export const validateCategoryParamRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const category = req.params.category;

    if (
        typeof category !== "string" ||
        category.trim().length < 1 ||
        category.trim().length > 80
    ) {
        issues.push(issue("params", "category", "Invalid category."));
    }

    return issues;
};

export const validateProductIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    return issues;
};

export const validateProductImageIdsRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    positiveRouteId(req, "imageId", issues);
    return issues;
};

export const validateCreateProductRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["sku", "name", "price", "discountPercent", "description", "shortDescription", "stock", "shippingWeightGrams", "category", "categories", "subcategories", "fiscalTaxLabel", "isFeatured", "featuredSortOrder"],
        issues
    );

    requiredString("body", body, "sku", issues, { pattern: SKU_PATTERN });
    requiredString("body", body, "name", issues, { min: 1, max: 120 });
    requiredString("body", body, "price", issues, { pattern: MONEY_PATTERN });
    optionalInteger("body", body, "discountPercent", issues, 0, 100);
    optionalString("body", body, "description", issues, {
        max: 20_000,
        nullable: true
    });
    optionalString("body", body, "shortDescription", issues, {
        max: 600,
        nullable: true
    });
    requiredInteger("body", body, "stock", issues, 0, 4_294_967_295);
    requiredInteger("body", body, "shippingWeightGrams", issues, 1, 31_500);
    requiredString("body", body, "category", issues, { min: 1, max: 80 });
    optionalStringArray("body", body, "categories", issues, { minItems: 1, maxItems: 12, maxLength: 80 });
    optionalProductSubcategories(body, issues);
    requiredString("body", body, "fiscalTaxLabel", issues, {
        pattern: FISCAL_LABEL_PATTERN
    });
    optionalBoolean("body", body, "isFeatured", issues);
    optionalInteger("body", body, "featuredSortOrder", issues, 0, 10_000);

    return issues;
};

export const validateUpdateProductRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["sku", "name", "price", "discountPercent", "description", "shortDescription", "stock", "expectedStock", "shippingWeightGrams", "category", "categories", "subcategories", "fiscalTaxLabel", "isFeatured", "featuredSortOrder"],
        issues
    );

    if (Object.keys(body).length === 0) {
        issues.push(issue("body", "", "At least one product field is required."));
    }

    optionalString("body", body, "sku", issues, { pattern: SKU_PATTERN });
    optionalString("body", body, "name", issues, { min: 1, max: 120 });
    optionalString("body", body, "price", issues, { pattern: MONEY_PATTERN });
    optionalInteger("body", body, "discountPercent", issues, 0, 100);
    optionalString("body", body, "description", issues, {
        max: 20_000,
        nullable: true
    });
    optionalString("body", body, "shortDescription", issues, {
        max: 600,
        nullable: true
    });
    optionalInteger("body", body, "stock", issues, 0, 4_294_967_295);
    optionalInteger("body", body, "expectedStock", issues, 0, 4_294_967_295);
    if (body.stock !== undefined && body.expectedStock === undefined) issues.push(issue("body", "expectedStock", "Expected stock is required when changing product stock."));
    if (body.stock === undefined && body.expectedStock !== undefined) issues.push(issue("body", "expectedStock", "Expected stock can only be sent with a stock change."));
    optionalInteger("body", body, "shippingWeightGrams", issues, 1, 31_500);
    optionalString("body", body, "category", issues, { min: 1, max: 80 });
    optionalStringArray("body", body, "categories", issues, { minItems: 1, maxItems: 12, maxLength: 80 });
    optionalProductSubcategories(body, issues);
    optionalString("body", body, "fiscalTaxLabel", issues, {
        pattern: FISCAL_LABEL_PATTERN
    });
    optionalBoolean("body", body, "isFeatured", issues);
    optionalInteger("body", body, "featuredSortOrder", issues, 0, 10_000);

    return issues;
};

export const validateUpdateStockRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["stock", "expectedStock"], issues);
    requiredInteger("body", body, "stock", issues, 0, 4_294_967_295);
    requiredInteger("body", body, "expectedStock", issues, 0, 4_294_967_295);

    return issues;
};

export const validateUploadIntentRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["contentType", "contentLength", "replaceImageId"], issues);
    requiredString("body", body, "contentType", issues, {
        allowed: ["image/jpeg", "image/png", "image/webp"]
    });
    requiredInteger("body", body, "contentLength", issues, 1, 100_000_000);
    optionalInteger("body", body, "replaceImageId", issues, 1, Number.MAX_SAFE_INTEGER);

    return issues;
};

export const validateFinalizeImageRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["uploadToken", "altText", "sortOrder", "theme"], issues);
    requiredString("body", body, "uploadToken", issues, { min: 20, max: 5000 });
    optionalString("body", body, "altText", issues, { max: 200 });
    optionalInteger("body", body, "sortOrder", issues, 0, 10_000);
    optionalString("body", body, "theme", issues, { allowed: ["light", "dark", "shared", "featured"] });

    return issues;
};

export const validateImageMetadataRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    positiveRouteId(req, "imageId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["altText", "sortOrder"], issues);

    if (Object.keys(body).length === 0) {
        issues.push(issue("body", "", "At least one image field is required."));
    }

    optionalString("body", body, "altText", issues, { max: 200 });
    optionalInteger("body", body, "sortOrder", issues, 0, 10_000);

    return issues;
};

export const validateProductCategoriesRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    const body = bodyObject(req, issues);
    if (!body) return issues;
    rejectUnknownKeys("body", body, ["categories"], issues);
    optionalStringArray("body", body, "categories", issues, { minItems: 1, maxItems: 12, maxLength: 80 });
    if (!Array.isArray(body.categories)) issues.push(issue("body", "categories", "Categories are required."));
    return issues;
};

function validateVariantBody(req: Request, partial: boolean): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    if (partial) positiveRouteId(req, "variantId", issues);
    const body = bodyObject(req, issues);
    if (!body) return issues;
    rejectUnknownKeys("body", body, ["sku", "aroma", "size", "packageLabel", "price", "stock", "expectedStock", "sortOrder", "isActive"], issues);
    if (partial && Object.keys(body).length === 0) issues.push(issue("body", "", "At least one variant field is required."));
    if (partial) {
        optionalString("body", body, "sku", issues, { pattern: SKU_PATTERN });
        optionalString("body", body, "price", issues, { pattern: MONEY_PATTERN });
        optionalInteger("body", body, "stock", issues, 0, 4_294_967_295);
        optionalInteger("body", body, "expectedStock", issues, 0, 4_294_967_295);
        if (body.stock !== undefined && body.expectedStock === undefined) issues.push(issue("body", "expectedStock", "Expected stock is required when changing variant stock."));
        if (body.stock === undefined && body.expectedStock !== undefined) issues.push(issue("body", "expectedStock", "Expected stock can only be sent with a stock change."));
    } else {
        requiredString("body", body, "sku", issues, { pattern: SKU_PATTERN });
        requiredString("body", body, "price", issues, { pattern: MONEY_PATTERN });
        requiredInteger("body", body, "stock", issues, 0, 4_294_967_295);
    }
    optionalString("body", body, "aroma", issues, { max: 80, nullable: true });
    optionalString("body", body, "size", issues, { max: 80, nullable: true });
    optionalString("body", body, "packageLabel", issues, { max: 80, nullable: true });
    optionalInteger("body", body, "sortOrder", issues, 0, 10_000);
    optionalBoolean("body", body, "isActive", issues);
    return issues;
}

export const validateCreateProductVariantRequest: RequestValidator = (req) => validateVariantBody(req, false);
export const validateUpdateProductVariantRequest: RequestValidator = (req) => validateVariantBody(req, true);
export const validateProductVariantIdsRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    positiveRouteId(req, "variantId", issues);
    return issues;
};

export const validateCheckoutRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    validateIdempotencyHeader(req, issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        [
            "items",
            "paymentMethod",
            "shippingMethod",
            "customerName",
            "customerEmail",
            "customerPhone",
            "addressLine",
            "city",
            "postalCode",
            "countryCode",
            "termsAccepted"
        ],
        issues
    );

    const items = body.items;

    if (!Array.isArray(items) || items.length < 1 || items.length > 100) {
        issues.push(issue("body", "items", "Must contain between 1 and 100 items."));
    } else {
        items.forEach((value, index) => {
            if (!isRecord(value)) {
                issues.push(issue("body", `items.${index}`, "Must be an object."));
                return;
            }

            rejectUnknownKeys(
                "body",
                value,
                ["productId", "variantId", "quantity", "pack"],
                issues
            );
            requiredInteger(
                "body",
                value,
                "productId",
                issues,
                1,
                4_294_967_295
            );
            if (value.pack !== undefined) {
                if (!isRecord(value.pack)) issues.push(issue("body", `items.${index}.pack`, "Must be an object."));
                else {
                    rejectUnknownKeys("body", value.pack, ["id", "mode", "size", "count"], issues);
                    requiredString("body", value.pack, "id", issues, { min: 36, max: 36 });
                    requiredString("body", value.pack, "mode", issues, { allowed: ["fixed", "mixed"] });
                    requiredInteger("body", value.pack, "size", issues, 1, 1000);
                    requiredInteger("body", value.pack, "count", issues, 1, 1000);
                }
            }
            // Base products legitimately have no variant. Accept both an omitted
            // variantId and an explicit null for backwards-compatible checkout clients.
            if (value.variantId !== null) {
                optionalInteger(
                    "body",
                    value,
                    "variantId",
                    issues,
                    1,
                    Number.MAX_SAFE_INTEGER
                );
            }
            requiredInteger(
                "body",
                value,
                "quantity",
                issues,
                1,
                1000
            );
        });
    }

    const paymentMethod = requiredString(
        "body",
        body,
        "paymentMethod",
        issues,
        { allowed: Object.values(PaymentMethod) }
    );
    void paymentMethod;

    const shippingMethod = requiredString(
        "body",
        body,
        "shippingMethod",
        issues,
        { allowed: Object.values(ShippingMethod) }
    );

    requiredString("body", body, "customerName", issues, { min: 1, max: 120 });
    requiredString("body", body, "customerEmail", issues, {
        min: 3,
        max: 120,
        pattern: EMAIL_PATTERN
    });
    requiredString("body", body, "customerPhone", issues, {
        pattern: PHONE_PATTERN
    });

    const addressLine = optionalString(
        "body",
        body,
        "addressLine",
        issues,
        { max: 255, nullable: true }
    );
    const city = optionalString(
        "body",
        body,
        "city",
        issues,
        { max: 100, nullable: true }
    );
    const postalCode = optionalString(
        "body",
        body,
        "postalCode",
        issues,
        { max: 20, nullable: true }
    );

    const countryCode = optionalString(
        "body",
        body,
        "countryCode",
        issues,
        { pattern: COUNTRY_CODE_PATTERN }
    );

    if (countryCode && countryCode.toUpperCase() !== "RS") {
        issues.push(issue("body", "countryCode", "Only RS is currently supported."));
    }

    const termsAccepted = requiredBoolean(
        "body",
        body,
        "termsAccepted",
        issues
    );

    if (termsAccepted === false) {
        issues.push(issue("body", "termsAccepted", "Terms must be accepted."));
    }

    if (shippingMethod === ShippingMethod.DELIVERY) {
        if (!addressLine) {
            issues.push(issue("body", "addressLine", "Delivery address is required."));
        }
        if (!city) {
            issues.push(issue("body", "city", "City is required for delivery."));
        }
        if (!postalCode) {
            issues.push(issue("body", "postalCode", "Postal code is required for delivery."));
        }
    }

    return issues;
};

export const validateOrderIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    return issues;
};

export const validateOrderStatusRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys("body", body, ["status"], issues);
    requiredString("body", body, "status", issues, {
        allowed: [
            OrderStatus.PROCESSING,
            OrderStatus.DELIVERED
        ]
    });

    return issues;
};

export const validatePaymentOrderIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    return issues;
};

export const validatePaymentCheckoutRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    validateIdempotencyHeader(req, issues);
    return issues;
};

export const validateMockCheckoutRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    for (const key of Object.keys(req.query)) {
        if (key !== "payment") {
            issues.push(issue("query", key, "Unknown query parameter."));
        }
    }

    const payment = req.query.payment;

    if (
        typeof payment !== "string" ||
        !MOCK_PAYMENT_ID_PATTERN.test(payment)
    ) {
        issues.push(issue("query", "payment", "Invalid mock payment id."));
    }

    return issues;
};

export const validateMockCompleteRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys("body", body, ["payment", "status"], issues);
    requiredString("body", body, "payment", issues, {
        pattern: MOCK_PAYMENT_ID_PATTERN
    });
    requiredString("body", body, "status", issues, {
        allowed: ["paid", "failed"]
    });

    return issues;
};

export const validateRefundOrderIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    return issues;
};

export const validateRefundIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "refundId", issues);
    return issues;
};

export const validateCreateRefundRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    validateIdempotencyHeader(req, issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["items", "refundShipping", "reason", "buyerId", "operation", "password", "code", "recoveryCode"],
        issues
    );

    const items = body.items;

    if (items !== undefined) {
        if (!Array.isArray(items) || items.length > 100) {
            issues.push(issue("body", "items", "Must be an array with at most 100 items."));
        } else {
            items.forEach((value, index) => {
                if (!isRecord(value)) {
                    issues.push(issue("body", `items.${index}`, "Must be an object."));
                    return;
                }

                rejectUnknownKeys(
                    "body",
                    value,
                    ["orderItemId", "quantity"],
                    issues
                );
                requiredInteger(
                    "body",
                    value,
                    "orderItemId",
                    issues,
                    1,
                    Number.MAX_SAFE_INTEGER
                );
                requiredInteger(
                    "body",
                    value,
                    "quantity",
                    issues,
                    1,
                    1_000_000
                );
            });
        }
    }

    const refundShipping = optionalBoolean(
        "body",
        body,
        "refundShipping",
        issues
    );

    optionalString("body", body, "reason", issues, {
        max: 500,
        nullable: true
    });
    requiredString("body", body, "buyerId", issues, {
        min: 4,
        max: 20,
        pattern: /^\d{2}:[^:\s\r\n]{1,17}$/
    });
    optionalString("body", body, "operation", issues, {
        allowed: Object.values(RefundOperation)
    });

    if (
        (!Array.isArray(items) || items.length === 0) &&
        refundShipping !== true
    ) {
        issues.push(
            issue(
                "body",
                "items",
                "Refund must contain at least one item or refundShipping=true."
            )
        );
    }

    validateAdminStepUpBody(body, issues);
    return issues;
};

export const validateAdminFinancialRefundRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "refundId", issues);
    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["password", "code", "recoveryCode"], issues);
    validateAdminStepUpBody(body, issues);
    return issues;
};

export const validateConfirmManualRefundRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "refundId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["providerRefundId", "password", "code", "recoveryCode"],
        issues
    );
    optionalString("body", body, "providerRefundId", issues, {
        min: 1,
        max: 180,
        nullable: true
    });

    validateAdminStepUpBody(body, issues);
    return issues;
};

export const validateFiscalOrderIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    return issues;
};

export const validateFiscalAdminOrderRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["password", "code", "recoveryCode"],
        issues
    );
    validateAdminStepUpBody(body, issues);
    return issues;
};

export const validateFiscalRefundRetryRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    positiveRouteId(req, "refundId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["password", "code", "recoveryCode"],
        issues
    );
    validateAdminStepUpBody(body, issues);
    return issues;
};

export const validateFiscalProcessRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["limit", "password", "code", "recoveryCode"],
        issues
    );
    optionalInteger("body", body, "limit", issues, 1, 50);
    validateAdminStepUpBody(body, issues);

    return issues;
};

export const validateShippingOrderIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    return issues;
};

export const validateCreateShipmentRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "orderId", issues);
    validateIdempotencyHeader(req, issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["carrier", "trackingNumber", "trackingUrl"],
        issues
    );

    requiredString("body", body, "carrier", issues, {
        min: 1,
        max: 80
    });

    requiredString("body", body, "trackingNumber", issues, {
        min: 1,
        max: 120
    });

    const trackingUrl = optionalString(
        "body",
        body,
        "trackingUrl",
        issues,
        { max: 1000, nullable: true }
    );

    if (trackingUrl) {
        try {
            const parsed = new URL(trackingUrl);
            if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
                throw new Error();
            }
        } catch {
            issues.push(issue("body", "trackingUrl", "Must be a valid HTTP(S) URL."));
        }
    }

    return issues;
};

export const validateUpdateShipmentStatusRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "shipmentId", issues);
    validateIdempotencyHeader(req, issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["status", "description", "location", "occurredAt"],
        issues
    );

    requiredString("body", body, "status", issues, {
        allowed: Object.values(ShipmentStatus)
    });

    optionalString("body", body, "description", issues, {
        max: 500,
        nullable: true
    });

    optionalString("body", body, "location", issues, {
        max: 160,
        nullable: true
    });

    const occurredAt = optionalString(
        "body",
        body,
        "occurredAt",
        issues,
        { max: 40, nullable: true }
    );

    if (occurredAt && Number.isNaN(Date.parse(occurredAt))) {
        issues.push(
            issue(
                "body",
                "occurredAt",
                "Must be a valid ISO date-time."
            )
        );
    }

    return issues;
};


const ACCOUNT_SESSION_UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const validateAccountProfileUpdateRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["name", "lastname", "username", "avatarUrl"],
        issues
    );

    if (Object.keys(body).length === 0) {
        issues.push(
            issue(
                "body",
                "",
                "At least one profile field is required."
            )
        );
    }

    optionalString("body", body, "name", issues, {
        min: 1,
        max: 60
    });

    optionalString("body", body, "lastname", issues, {
        min: 1,
        max: 60
    });

    optionalString("body", body, "username", issues, {
        min: 3,
        max: 40
    });

    const avatarUrl = optionalString(
        "body",
        body,
        "avatarUrl",
        issues,
        {
            max: 500,
            nullable: true
        }
    );

    if (avatarUrl) {
        try {
            const parsed = new URL(avatarUrl);

            if (
                parsed.protocol !== "https:" &&
                parsed.protocol !== "http:"
            ) {
                throw new Error();
            }
        } catch {
            issues.push(
                issue(
                    "body",
                    "avatarUrl",
                    "Must be a valid HTTP(S) URL."
                )
            );
        }
    }

    return issues;
};

export const validateAccountEmailChangeRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["newEmail", "password", "code", "recoveryCode"],
        issues
    );

    requiredString("body", body, "newEmail", issues, {
        min: 3,
        max: 120,
        pattern: EMAIL_PATTERN
    });

    requiredString("body", body, "password", issues, {
        min: 1,
        max: 128,
        trim: false
    });

    optionalString("body", body, "code", issues, {
        pattern: TOTP_PATTERN
    });

    optionalString("body", body, "recoveryCode", issues, {
        pattern: RECOVERY_CODE_PATTERN
    });

    return issues;
};

export const validateAccountPasswordChangeRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["currentPassword", "newPassword", "code", "recoveryCode"],
        issues
    );

    requiredString("body", body, "currentPassword", issues, {
        min: 1,
        max: 128,
        trim: false
    });

    requiredString("body", body, "newPassword", issues, {
        min: 12,
        max: 128,
        trim: false
    });

    optionalString("body", body, "code", issues, {
        pattern: TOTP_PATTERN
    });

    optionalString("body", body, "recoveryCode", issues, {
        pattern: RECOVERY_CODE_PATTERN
    });

    return issues;
};

export const validateAccountSessionIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const value = req.params.sessionId;

    if (
        typeof value !== "string" ||
        !ACCOUNT_SESSION_UUID_PATTERN.test(value)
    ) {
        issues.push(
            issue(
                "params",
                "sessionId",
                "Must be a valid session UUID."
            )
        );
    }

    return issues;
};

export const validateAccountDeactivateRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    const body = bodyObject(req, issues);

    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["password", "code", "recoveryCode"],
        issues
    );

    requiredString("body", body, "password", issues, {
        min: 1,
        max: 128,
        trim: false
    });

    optionalString("body", body, "code", issues, {
        pattern: TOTP_PATTERN
    });

    optionalString("body", body, "recoveryCode", issues, {
        pattern: RECOVERY_CODE_PATTERN
    });

    return issues;
};


// =========================================================
// STEP 11: ADMIN VALIDATION
// =========================================================

function adminQueryString(
    req: Request,
    key: string,
    issues: ValidationIssue[],
    options: {
        max?: number;
        allowed?: readonly string[];
    } = {}
): string | undefined {
    const raw = req.query[key];

    if (raw === undefined) {
        return undefined;
    }

    if (typeof raw !== "string") {
        issues.push(issue("query", key, "Must be a single string value."));
        return undefined;
    }

    const value = raw.trim();

    if (options.max !== undefined && value.length > options.max) {
        issues.push(
            issue(
                "query",
                key,
                `Must contain at most ${options.max} characters.`
            )
        );
    }

    if (options.allowed && !options.allowed.includes(value)) {
        issues.push(issue("query", key, "Invalid value."));
    }

    return value || undefined;
}

function adminBooleanQuery(
    req: Request,
    key: string,
    issues: ValidationIssue[]
): void {
    const value = adminQueryString(req, key, issues);

    if (
        value !== undefined &&
        value !== "true" &&
        value !== "false"
    ) {
        issues.push(issue("query", key, "Must be true or false."));
    }
}

function adminPositiveIntegerQuery(
    req: Request,
    key: string,
    issues: ValidationIssue[],
    max = Number.MAX_SAFE_INTEGER
): void {
    const value = adminQueryString(req, key, issues);

    if (value === undefined) {
        return;
    }

    if (!/^\d+$/.test(value)) {
        issues.push(issue("query", key, "Must be a positive integer."));
        return;
    }

    const parsed = Number(value);

    if (
        !Number.isSafeInteger(parsed) ||
        parsed < 1 ||
        parsed > max
    ) {
        issues.push(
            issue(
                "query",
                key,
                `Must be between 1 and ${max}.`
            )
        );
    }
}

function adminListQuery(
    req: Request,
    issues: ValidationIssue[],
    additionalKeys: readonly string[]
): void {
    const allowed = new Set([
        "page",
        "pageSize",
        ...additionalKeys
    ]);

    for (const key of Object.keys(req.query)) {
        if (!allowed.has(key)) {
            issues.push(issue("query", key, "Unknown query parameter."));
        }
    }

    adminPositiveIntegerQuery(req, "page", issues, 1_000_000);
    adminPositiveIntegerQuery(req, "pageSize", issues, 100);
}

function validateAdminStepUpBody(
    body: Record<string, unknown>,
    issues: ValidationIssue[]
): void {
    requiredString("body", body, "password", issues, {
        min: 1,
        max: 128,
        trim: false
    });

    optionalString("body", body, "code", issues, {
        pattern: TOTP_PATTERN
    });

    optionalString("body", body, "recoveryCode", issues, {
        pattern: RECOVERY_CODE_PATTERN
    });

    oneOfSecondFactor(body, issues);
}

export const validateAdminUserListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    adminListQuery(
        req,
        issues,
        ["search", "role", "isActive", "emailVerified"]
    );

    adminQueryString(req, "search", issues, { max: 120 });
    adminQueryString(req, "role", issues, {
        allowed: Object.values(UserRole)
    });
    adminBooleanQuery(req, "isActive", issues);
    adminBooleanQuery(req, "emailVerified", issues);

    return issues;
};

export const validateAdminUserIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "userId", issues);
    return issues;
};

export const validateAdminUserActiveRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "userId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["isActive", "password", "code", "recoveryCode"],
        issues
    );

    requiredBoolean("body", body, "isActive", issues);
    validateAdminStepUpBody(body, issues);

    return issues;
};

export const validateAdminUserRoleRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "userId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["role", "password", "code", "recoveryCode"],
        issues
    );

    requiredString("body", body, "role", issues, {
        allowed: Object.values(UserRole)
    });
    validateAdminStepUpBody(body, issues);

    return issues;
};

export const validateAdminUserSessionRevokeRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "userId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys(
        "body",
        body,
        ["password", "code", "recoveryCode"],
        issues
    );

    validateAdminStepUpBody(body, issues);
    return issues;
};

export const validateAdminProductListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    adminListQuery(
        req,
        issues,
        [
            "search",
            "category",
            "isActive",
            "stockState",
            "lowStockThreshold"
        ]
    );

    adminQueryString(req, "search", issues, { max: 120 });
    adminQueryString(req, "category", issues, { max: 80 });
    adminBooleanQuery(req, "isActive", issues);
    adminQueryString(req, "stockState", issues, {
        allowed: ["all", "in_stock", "out_of_stock", "low_stock"]
    });
    adminPositiveIntegerQuery(
        req,
        "lowStockThreshold",
        issues,
        10_000
    );

    return issues;
};

export const validateAdminProductIdRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "productId", issues);
    return issues;
};

export const validateAdminProductActiveRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "productId", issues);

    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["isActive"], issues);
    requiredBoolean("body", body, "isActive", issues);

    return issues;
};

export const validateAdminOrderListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    adminListQuery(
        req,
        issues,
        [
            "search",
            "status",
            "paymentStatus",
            "paymentMethod",
            "shippingMethod"
        ]
    );

    adminQueryString(req, "search", issues, { max: 160 });
    adminQueryString(req, "status", issues, {
        allowed: Object.values(OrderStatus)
    });
    adminQueryString(req, "paymentStatus", issues, {
        allowed: Object.values(PaymentStatus)
    });
    adminQueryString(req, "paymentMethod", issues, {
        allowed: Object.values(PaymentMethod)
    });
    adminQueryString(req, "shippingMethod", issues, {
        allowed: Object.values(ShippingMethod)
    });

    return issues;
};

export const validateAdminPaymentListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    adminListQuery(
        req,
        issues,
        ["orderId", "status", "provider"]
    );

    adminPositiveIntegerQuery(req, "orderId", issues);
    adminQueryString(req, "status", issues, {
        allowed: Object.values(PaymentStatus)
    });
    adminQueryString(req, "provider", issues, { max: 50 });

    return issues;
};

export const validateAdminRefundListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    adminListQuery(
        req,
        issues,
        ["orderId", "status", "operation", "executionMode"]
    );

    adminPositiveIntegerQuery(req, "orderId", issues);
    adminQueryString(req, "status", issues, {
        allowed: Object.values(RefundStatus)
    });
    adminQueryString(req, "operation", issues, {
        allowed: Object.values(RefundOperation)
    });
    adminQueryString(req, "executionMode", issues, {
        allowed: ["automatic", "manual"]
    });

    return issues;
};

export const validateAdminShipmentListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    adminListQuery(
        req,
        issues,
        ["orderId", "status", "carrier"]
    );

    adminPositiveIntegerQuery(req, "orderId", issues);
    adminQueryString(req, "status", issues, {
        allowed: Object.values(ShipmentStatus)
    });
    adminQueryString(req, "carrier", issues, { max: 80 });

    return issues;
};

export const validateAdminAuditListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    adminListQuery(
        req,
        issues,
        ["actorUserId", "action", "entityType", "entityId"]
    );

    adminPositiveIntegerQuery(req, "actorUserId", issues);
    adminQueryString(req, "action", issues, { max: 120 });
    adminQueryString(req, "entityType", issues, { max: 80 });
    adminQueryString(req, "entityId", issues, { max: 120 });

    return issues;
};


export const validateAdminCashPaidRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);

    // This action intentionally has no step-up payload. Accept either no body
    // or an empty JSON object, but reject unexpected fields.
    if (req.body === undefined || req.body === null) {
        return issues;
    }

    if (!isRecord(req.body)) {
        issues.push(issue("body", "", "Request body must be a JSON object."));
        return issues;
    }

    rejectUnknownKeys("body", req.body, [], issues);
    return issues;
};

export const validateAdminFinancialOrderRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "id", issues);
    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["password", "code", "recoveryCode"], issues);
    validateAdminStepUpBody(body, issues);
    return issues;
};

export const validateReconciliationListRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];

    for (const key of Object.keys(req.query)) {
        if (key !== "limit") {
            issues.push(issue("query", key, "Unknown query parameter."));
        }
    }

    adminPositiveIntegerQuery(req, "limit", issues, 200);
    return issues;
};

export const validateReconciliationJobRequest: RequestValidator = (req) => {
    const issues: ValidationIssue[] = [];
    positiveRouteId(req, "jobId", issues);
    const body = bodyObject(req, issues);
    if (!body) return issues;

    rejectUnknownKeys("body", body, ["password", "code", "recoveryCode"], issues);
    validateAdminStepUpBody(body, issues);
    return issues;
};

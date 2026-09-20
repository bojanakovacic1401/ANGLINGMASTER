export enum AccountTokenType {
    EMAIL_VERIFICATION = "email_verification",
    PASSWORD_RESET = "password_reset"
}

export enum RefundStatus {
    PENDING = "pending",
    SUCCEEDED = "succeeded",
    FAILED = "failed"
}

export enum FiscalReceiptStatus {
    PENDING = "pending",
    ISSUED = "issued",
    FAILED = "failed"
}

export enum FiscalReceiptType {
    SALE = "sale",
    REFUND = "refund"
}

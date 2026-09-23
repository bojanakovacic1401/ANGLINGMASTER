export enum EmailTemplate {
    CONTACT_MESSAGE = "contact_message",
    EMAIL_VERIFICATION = "email_verification",
    PASSWORD_RESET = "password_reset",
    ORDER_CREATED = "order_created",
    PAYMENT_PAID = "payment_paid",
    PAYMENT_FAILED = "payment_failed",
    ORDER_STATUS = "order_status",
    FISCAL_RECEIPT = "fiscal_receipt"
}

export enum EmailOutboxStatus {
    PENDING = "pending",
    PROCESSING = "processing",
    SENT = "sent",
    FAILED = "failed"
}

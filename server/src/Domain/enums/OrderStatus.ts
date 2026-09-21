export enum OrderStatus {
    PENDING = "pending",
    CONFIRMED = "confirmed",
    PROCESSING = "processing",
    SHIPPED = "shipped",
    DELIVERED = "delivered",
    CANCELLED = "cancelled"
}

export enum PaymentStatus {
    UNPAID = "unpaid",
    PENDING = "pending",
    PAID = "paid",
    FAILED = "failed",
    REFUNDED = "refunded",
    PARTIALLY_REFUNDED = "partially_refunded"
}

export enum PaymentMethod {
    CASH = "cash",
    CARD = "card"
}

export enum ShippingMethod {
    IN_STORE = "store",
    DELIVERY = "delivery"
}

export enum InventoryReservationStatus {
    ACTIVE = "active",
    CONSUMED = "consumed",
    RELEASED = "released",
    EXPIRED = "expired"
}

export enum InventoryReservationReleaseReason {
    PAYMENT_TIMEOUT = "payment_timeout",
    PAYMENT_FAILED = "payment_failed",
    ADMIN_CANCELLED = "admin_cancelled",
    COD_CONFIRMATION_TIMEOUT = "cod_confirmation_timeout",
    MANUAL = "manual"
}

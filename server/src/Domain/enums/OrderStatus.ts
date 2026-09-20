export enum OrderStatus {
    PENDING = "pending",
    PROCESSING = "processing",
    SHIPPED = "shipped",
    DELIVERED = "delivered",
    CANCELLED = "cancelled"
}

export enum PaymentStatus {
    UNPAID = "unpaid",
    PAID = "paid",
    REFUNDED = "refunded"
}

export enum PaymentMethod {
    CASH = "cash",
    CARD = "card"
}

export enum ShippingMethod{
    IN_STORE = "store",
    DELIVERY = "delivery"
}
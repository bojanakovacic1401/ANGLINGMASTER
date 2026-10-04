import {
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ShippingMethod
} from "../enums/OrderStatus";

import { WholesaleOrderSnapshot } from "../wholesale";

export class Order {
    public wholesale: WholesaleOrderSnapshot | null = null;
    public constructor(
        public id: number = 0,
        public orderNumber: string = "",
        public userId: number | null = null,
        public customerName: string = "",
        public customerEmail: string = "",
        public customerPhone: string = "",
        public addressLine: string | null = null,
        public city: string | null = null,
        public postalCode: string | null = null,
        public countryCode: string = "RS",
        public subtotal: string = "0.00",
        public shippingCost: string = "0.00",
        public totalAmount: string = "0.00",
        public currency: string = "RSD",
        public status: OrderStatus = OrderStatus.PENDING,
        public paymentStatus: PaymentStatus = PaymentStatus.UNPAID,
        public paymentMethod: PaymentMethod = PaymentMethod.CASH,
        public shippingMethod: ShippingMethod = ShippingMethod.DELIVERY,
        public carrier: string | null = null,
        public trackingNumber: string | null = null,
        public trackingUrl: string | null = null,
        public shippedAt: Date | null = null,
        public deliveredAt: Date | null = null,
        public cancelledAt: Date | null = null,
        public termsVersion: string = "",
        public termsAcceptedAt: Date | null = null,
        public createdAt: Date | null = null,
        public updatedAt: Date | null = null
    ) {}
}

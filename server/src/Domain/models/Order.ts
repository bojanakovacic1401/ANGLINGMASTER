import { OrderStatus, PaymentStatus, PaymentMethod, ShippingMethod } from "../enums/OrderStatus";

export class Order {

    public constructor(
        public id: number = 0,
        public userId: number = 0,
        public subtotal: number = 0,
        public shippingCost: number = 0,
        public totalAmount: number = 0,
        public status: OrderStatus = OrderStatus.PENDING,
        public paymentStatus: PaymentStatus = PaymentStatus.UNPAID,
        public paymentMethod: PaymentMethod = PaymentMethod.CASH,
        public shippingMethod: ShippingMethod = ShippingMethod.DELIVERY,
        public createdAt: Date | null = null
    ) {}

}
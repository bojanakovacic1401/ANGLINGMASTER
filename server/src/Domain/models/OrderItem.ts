export class OrderItem {
    public constructor(
        public id: number = 0,
        public orderId: number = 0,
        public productId: number = 0,
        public quantity: number = 1,
        public unitPrice: number = 0
    ) {}

}
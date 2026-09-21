export class OrderItem {
    public constructor(
        public id: number = 0,
        public orderId: number = 0,
        public productId: number = 0,
        public variantId: number | null = null,
        public sku: string = "",
        public productName: string = "",
        public quantity: number = 1,
        public unitPrice: string = "0.00",
        public fiscalTaxLabel: string = ""
    ) {}
}

export class ProductVariant {
    public constructor(
        public id: number = 0,
        public productId: number = 0,
        public sku: string = "",
        public aroma: string | null = null,
        public size: string | null = null,
        public packageLabel: string | null = null,
        /** Money is represented as a decimal string, e.g. "590.00". */
        public price: string = "0.00",
        public stock: number = 0,
        public isActive: boolean = true,
        public sortOrder: number = 0,
        public createdAt: Date | null = null,
        public updatedAt: Date | null = null
    ) {}
}

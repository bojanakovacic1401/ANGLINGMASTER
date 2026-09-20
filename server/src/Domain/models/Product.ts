export class Product {
    public constructor(
        public id: number = 0,
        public sku: string = "",
        public name: string = "",
        /** Money is represented as a decimal string, e.g. "1299.90". */
        public price: string = "0.00",
        public description: string | null = null,
        public image: string | null = null,
        public stock: number = 0,
        public category: string = "",
        /** Fiscal tax label assigned by the merchant/accountant for Serbian eFiscalization. */
        public fiscalTaxLabel: string | null = null,
        public isActive: boolean = true,
        public createdAt: Date | null = null,
        public updatedAt: Date | null = null
    ) {}
}

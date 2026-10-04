import { ProductVariant } from "./ProductVariant";
import { ProductSubcategory } from "../productSubcategories";

export class Product {
    public subcategories: ProductSubcategory[] = [];
    public constructor(
        public id: number = 0,
        public sku: string = "",
        public name: string = "",
        /** Base/fallback regular money value. Variant products use variant prices. */
        public price: string = "0.00",
        /** Product-wide percentage discount applied to base and variant prices. */
        public discountPercent: number = 0,
        public description: string | null = null,
        public shortDescription: string | null = null,
        public image: string | null = null,
        /** Base/fallback stock. Variant products use variant stock. */
        public stock: number = 0,
        /** Shipping weight used for Pošta Srbije CC / otkupni paket calculation. */
        public shippingWeightGrams: number = 500,
        /** Primary category kept for backwards compatibility. */
        public category: string = "",
        public fiscalTaxLabel: string | null = null,
        public isFeatured: boolean = false,
        public featuredSortOrder: number = 0,
        public isActive: boolean = true,
        public createdAt: Date | null = null,
        public updatedAt: Date | null = null,
        public categories: string[] = [],
        public variants: ProductVariant[] = []
    ) {}
}

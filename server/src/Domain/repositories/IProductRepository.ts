import { Product } from "../models/Product";
import { ProductVariant } from "../models/ProductVariant";
import { ProductSubcategory } from "../productSubcategories";

export type CreateProductInput = {
    sku: string;
    name: string;
    price: string;
    discountPercent: number;
    description: string | null;
    shortDescription: string | null;
    image: string | null;
    stock: number;
    shippingWeightGrams: number;
    category: string;
    categories?: string[];
    subcategories?: ProductSubcategory[];
    fiscalTaxLabel: string;
    isFeatured?: boolean;
    featuredSortOrder?: number;
};

export type UpdateProductDetailsInput = {
    sku: string;
    name: string;
    price: string;
    discountPercent: number;
    description: string | null;
    shortDescription: string | null;
    image: string | null;
    shippingWeightGrams: number;
    category: string;
    categories?: string[];
    subcategories?: ProductSubcategory[];
    fiscalTaxLabel: string;
    isFeatured: boolean;
    featuredSortOrder: number;
    stock?: number;
    expectedStock?: number;
};

export type CreateProductVariantInput = {
    sku: string;
    aroma: string | null;
    size: string | null;
    packageLabel: string | null;
    price: string;
    stock: number;
    sortOrder?: number;
    isActive?: boolean;
};

export type UpdateProductVariantInput = Partial<CreateProductVariantInput> & {
    isActive?: boolean;
    expectedStock?: number;
};

export type StockAwareUpdateResult = "updated" | "not_found" | "stock_conflict";

export interface IProductRepository {
    create(product: CreateProductInput): Promise<Product>;
    findById(id: number, includeInactive?: boolean): Promise<Product | null>;
    findByCategory(category: string): Promise<Product[]>;
    findAll(limit?: number, offset?: number): Promise<Product[]>;
    updateDetails(id: number, product: UpdateProductDetailsInput): Promise<StockAwareUpdateResult>;
    updateStock(id: number, stock: number, expectedStock: number): Promise<StockAwareUpdateResult>;
    setCategories(id: number, categories: string[]): Promise<void>;
    listSubcategories(): Promise<ProductSubcategory[]>;
    createVariant(productId: number, variant: CreateProductVariantInput): Promise<ProductVariant>;
    updateVariant(productId: number, variantId: number, variant: UpdateProductVariantInput): Promise<StockAwareUpdateResult>;
    deactivateVariant(productId: number, variantId: number): Promise<boolean>;
    search(searchTerm: string, limit?: number): Promise<Product[]>;
    deactivate(id: number): Promise<boolean>;
    hardDelete(id: number): Promise<"deleted" | "referenced" | "not_found">;
}

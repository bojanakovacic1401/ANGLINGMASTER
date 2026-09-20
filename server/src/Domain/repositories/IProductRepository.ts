import { Product } from "../models/Product";

export type CreateProductInput = {
    sku: string;
    name: string;
    /** Decimal string, e.g. "1299.90". */
    price: string;
    description: string | null;
    image: string | null;
    stock: number;
    category: string;
    fiscalTaxLabel: string;
};

export type UpdateProductDetailsInput = {
    sku: string;
    name: string;
    price: string;
    description: string | null;
    image: string | null;
    category: string;
    fiscalTaxLabel: string;
};

export interface IProductRepository {
    create(product: CreateProductInput): Promise<Product>;
    findById(id: number, includeInactive?: boolean): Promise<Product | null>;
    findByCategory(category: string): Promise<Product[]>;
    findAll(limit?: number, offset?: number): Promise<Product[]>;
    updateDetails(id: number, product: UpdateProductDetailsInput): Promise<boolean>;
    updateStock(id: number, stock: number): Promise<boolean>;
    search(searchTerm: string, limit?: number): Promise<Product[]>;
    deactivate(id: number): Promise<boolean>;
}

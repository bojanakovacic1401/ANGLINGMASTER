import {Product} from "../models/Product";

export type CreateProductInput = {
    name: string;
    price: number;
    description: string | null;
    image: string | null;
    stock: number;
    category: string;
};

export interface IProductRepository{
    create(product: CreateProductInput): Promise<Product>;
    findById(id: number): Promise<Product | null>;
    findByCategory(category: string): Promise<Product[]>;
    delete(id: number): Promise<boolean>;
    findAll(): Promise<Product[]>;
    updateStock(id: number, stock: number): Promise<boolean>;
    search(searchTerm: string): Promise<Product[]>;
}
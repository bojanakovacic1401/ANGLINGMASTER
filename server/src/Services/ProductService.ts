import {
    CreateProductInput,
    IProductRepository
} from "../Domain/repositories/IProductRepository";

import { Product } from "../Domain/models/Product";
import { HttpError } from "../Middleware/errorMiddleware";

export class ProductService {

    public constructor(
        private productRepository: IProductRepository
    ) {}

    public async create(
        input: CreateProductInput
    ): Promise<Product> {

        const name = input.name?.trim();
        const category = input.category?.trim();

        if (!name) {
            throw new HttpError(400, "Product name is required.");
        }

        if (!category) {
            throw new HttpError(400, "Product category is required.");
        }

        if (!Number.isFinite(input.price) || input.price < 0) {
            throw new HttpError(400, "Invalid product price.");
        }

        if (
            !Number.isInteger(input.stock) ||
            input.stock < 0
        ) {
            throw new HttpError(400, "Invalid stock.");
        }

        return this.productRepository.create({
            name,
            price: input.price,
            description: input.description?.trim() || null,
            image: input.image ?? null,
            stock: input.stock,
            category
        });
    }

    public async getById(id: number): Promise<Product> {

        if (!Number.isInteger(id) || id <= 0) {
            throw new HttpError(400, "Invalid product id.");
        }

        const product =
            await this.productRepository.findById(id);

        if (!product) {
            throw new HttpError(404, "Product not found.");
        }

        return product;
    }

    public async getAll(): Promise<Product[]> {
        return this.productRepository.findAll();
    }

    public async getByCategory(
        category: string
    ): Promise<Product[]> {

        const normalizedCategory = category?.trim();

        if (!normalizedCategory) {
            throw new HttpError(400, "Category is required.");
        }

        return this.productRepository.findByCategory(
            normalizedCategory
        );
    }

    public async search(
        searchTerm: string
    ): Promise<Product[]> {

        const term = searchTerm?.trim();

        if (!term) {
            return [];
        }

        return this.productRepository.search(term);
    }

    public async updateStock(
        id: number,
        stock: number
    ): Promise<void> {

        if (
            !Number.isInteger(stock) ||
            stock < 0
        ) {
            throw new HttpError(400, "Invalid stock.");
        }

        const updated =
            await this.productRepository.updateStock(
                id,
                stock
            );

        if (!updated) {
            throw new HttpError(404, "Product not found.");
        }
    }
}
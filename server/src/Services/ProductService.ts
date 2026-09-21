import {
    CreateProductInput,
    IProductRepository
} from "../Domain/repositories/IProductRepository";
import { Product } from "../Domain/models/Product";
import { HttpError } from "../Middleware/errorMiddleware";

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,79}$/;
const FISCAL_TAX_LABEL_PATTERN = /^\S{1,10}$/u;

export class ProductService {
    public constructor(private productRepository: IProductRepository) {}

    public async create(input: CreateProductInput): Promise<Product> {
        const sku = input.sku?.trim().toUpperCase();
        const name = input.name?.trim();
        const category = input.category?.trim();
        const fiscalTaxLabel = this.normalizeFiscalTaxLabel(
            input.fiscalTaxLabel
        );
        const price = this.normalizeMoney(input.price);

        if (!sku || !SKU_PATTERN.test(sku)) {
            throw new HttpError(400, "Invalid SKU.");
        }

        if (!name || name.length > 120) {
            throw new HttpError(400, "Invalid product name.");
        }

        if (!category || category.length > 80) {
            throw new HttpError(400, "Invalid product category.");
        }

        if (!Number.isInteger(input.stock) || input.stock < 0) {
            throw new HttpError(400, "Invalid stock.");
        }

        if (input.image) {
            throw new HttpError(
                400,
                "Product images must be uploaded through the product image API."
            );
        }

        return this.productRepository.create({
            sku,
            name,
            price,
            description: input.description?.trim() || null,
            image: null,
            stock: input.stock,
            category,
            fiscalTaxLabel
        });
    }

    public async getById(id: number, includeInactive = false): Promise<Product> {
        this.validateId(id);

        const product = await this.productRepository.findById(id, includeInactive);

        if (!product) {
            throw new HttpError(404, "Product not found.");
        }

        return product;
    }

    public async getAll(page = 1, pageSize = 30): Promise<Product[]> {
        const { limit, offset } = this.pagination(page, pageSize);
        return this.productRepository.findAll(limit, offset);
    }

    public async getByCategory(category: string): Promise<Product[]> {
        const normalized = category?.trim();

        if (!normalized) {
            throw new HttpError(400, "Category is required.");
        }

        return this.productRepository.findByCategory(normalized);
    }

    public async search(searchTerm: string): Promise<Product[]> {
        const term = searchTerm?.trim();

        if (!term) {
            return [];
        }

        if (term.length > 100) {
            throw new HttpError(400, "Search term is too long.");
        }

        return this.productRepository.search(term, 30);
    }

    public async updateDetails(
        id: number,
        input: Partial<Omit<CreateProductInput, "stock">>
    ): Promise<Product> {
        this.validateId(id);

        const current = await this.productRepository.findById(id, true);
        if (!current) {
            throw new HttpError(404, "Product not found.");
        }

        if (input.image !== undefined) {
            throw new HttpError(
                400,
                "Product images must be managed through the product image API."
            );
        }

        const sku = (input.sku ?? current.sku).trim().toUpperCase();
        const name = (input.name ?? current.name).trim();
        const category = (input.category ?? current.category).trim();
        const price = input.price === undefined
            ? current.price
            : this.normalizeMoney(input.price);

        const fiscalTaxLabel = this.normalizeFiscalTaxLabel(
            input.fiscalTaxLabel ?? current.fiscalTaxLabel ?? ""
        );

        if (!SKU_PATTERN.test(sku)) {
            throw new HttpError(400, "Invalid SKU.");
        }

        if (!name || name.length > 120) {
            throw new HttpError(400, "Invalid product name.");
        }

        if (!category || category.length > 80) {
            throw new HttpError(400, "Invalid product category.");
        }

        const description = input.description === undefined
            ? current.description
            : input.description?.trim() || null;

        const updated = await this.productRepository.updateDetails(id, {
            sku,
            name,
            price,
            description,
            image: current.image,
            category,
            fiscalTaxLabel
        });

        if (!updated) {
            throw new HttpError(404, "Product not found.");
        }

        return this.getById(id, true);
    }

    public async updateStock(id: number, stock: number): Promise<void> {
        this.validateId(id);

        if (!Number.isInteger(stock) || stock < 0) {
            throw new HttpError(400, "Invalid stock.");
        }

        const updated = await this.productRepository.updateStock(id, stock);

        if (!updated) {
            throw new HttpError(404, "Product not found.");
        }
    }

    public async deactivate(id: number): Promise<void> {
        this.validateId(id);

        const updated = await this.productRepository.deactivate(id);

        if (!updated) {
            throw new HttpError(404, "Product not found.");
        }
    }

    private normalizeFiscalTaxLabel(value: string): string {
        const normalized = String(value ?? "").trim();

        if (!FISCAL_TAX_LABEL_PATTERN.test(normalized)) {
            throw new HttpError(
                400,
                "A valid fiscal tax label is required for every product."
            );
        }

        return normalized;
    }

    private normalizeMoney(value: string): string {
        const normalized = String(value).trim().replace(",", ".");

        if (!MONEY_PATTERN.test(normalized)) {
            throw new HttpError(400, "Invalid price.");
        }

        const [whole, fraction = ""] = normalized.split(".");
        return `${whole}.${fraction.padEnd(2, "0")}`;
    }

    private validateId(id: number): void {
        if (!Number.isInteger(id) || id <= 0) {
            throw new HttpError(400, "Invalid product id.");
        }
    }

    private pagination(page: number, pageSize: number): { limit: number; offset: number } {
        if (!Number.isInteger(page) || page < 1) {
            throw new HttpError(400, "Invalid page.");
        }

        if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
            throw new HttpError(400, "pageSize must be between 1 and 100.");
        }

        return {
            limit: pageSize,
            offset: (page - 1) * pageSize
        };
    }
}

import {
    CreateProductInput,
    CreateProductVariantInput,
    IProductRepository,
    UpdateProductVariantInput
} from "../Domain/repositories/IProductRepository";
import { Product } from "../Domain/models/Product";
import { ProductVariant } from "../Domain/models/ProductVariant";
import { HttpError } from "../Middleware/errorMiddleware";
import { normalizeProductSubcategories, ProductSubcategory } from "../Domain/productSubcategories";

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,79}$/;
const FISCAL_TAX_LABEL_PATTERN = /^\S{1,10}$/u;

export class ProductService {
    public constructor(private productRepository: IProductRepository) {}

    public async create(input: CreateProductInput): Promise<Product> {
        const sku = input.sku?.trim().toUpperCase();
        const name = input.name?.trim();
        const categories = this.normalizeCategories(input.categories?.length ? input.categories : [input.category]);
        const category = categories[0];
        const fiscalTaxLabel = this.normalizeFiscalTaxLabel(input.fiscalTaxLabel);
        const price = this.normalizeMoney(input.price);
        const discountPercent = this.normalizeDiscountPercent(input.discountPercent);

        if (!sku || !SKU_PATTERN.test(sku)) throw new HttpError(400, "Invalid SKU.");
        if (!name || name.length > 120) throw new HttpError(400, "Invalid product name.");
        if (!Number.isInteger(input.stock) || input.stock < 0) throw new HttpError(400, "Invalid stock.");
        if (!Number.isInteger(input.shippingWeightGrams) || input.shippingWeightGrams < 1 || input.shippingWeightGrams > 31_500) {
            throw new HttpError(400, "Shipping weight must be between 1 and 31500 grams.");
        }
        if (input.image) throw new HttpError(400, "Product images must be uploaded through the product image API.");

        return this.productRepository.create({
            sku,
            name,
            price,
            discountPercent,
            description: input.description?.trim() || null,
            shortDescription: input.shortDescription?.trim() || null,
            image: null,
            stock: input.stock,
            shippingWeightGrams: input.shippingWeightGrams,
            category,
            categories,
            subcategories: normalizeProductSubcategories(input.subcategories ?? [], categories),
            fiscalTaxLabel,
            isFeatured: Boolean(input.isFeatured),
            featuredSortOrder: this.normalizeFeaturedSortOrder(input.featuredSortOrder)
        });
    }

    public async getById(id: number, includeInactive = false): Promise<Product> {
        this.validateId(id);
        const product = await this.productRepository.findById(id, includeInactive);
        if (!product) throw new HttpError(404, "Product not found.");
        return product;
    }

    public async getAll(page = 1, pageSize = 30): Promise<Product[]> {
        const { limit, offset } = this.pagination(page, pageSize);
        return this.productRepository.findAll(limit, offset);
    }

    public async getByCategory(category: string): Promise<Product[]> {
        const normalized = category?.trim();
        if (!normalized) throw new HttpError(400, "Category is required.");
        return this.productRepository.findByCategory(normalized);
    }

    public async search(searchTerm: string): Promise<Product[]> {
        const term = searchTerm?.trim();
        if (!term) return [];
        if (term.length > 100) throw new HttpError(400, "Search term is too long.");
        return this.productRepository.search(term, 30);
    }

    public async updateDetails(
        id: number,
        input: Partial<Omit<CreateProductInput, "stock">> & { stock?: number; expectedStock?: number }
    ): Promise<Product> {
        this.validateId(id);
        const current = await this.productRepository.findById(id, true);
        if (!current) throw new HttpError(404, "Product not found.");
        if (input.image !== undefined) throw new HttpError(400, "Product images must be managed through the product image API.");

        const sku = (input.sku ?? current.sku).trim().toUpperCase();
        const name = (input.name ?? current.name).trim();
        const categories = input.categories !== undefined
            ? this.normalizeCategories(input.categories)
            : current.categories.length ? current.categories : [current.category];
        const category = categories[0];
        const price = input.price === undefined ? current.price : this.normalizeMoney(input.price);
        const subcategories = input.subcategories !== undefined
            ? normalizeProductSubcategories(input.subcategories, categories)
            : normalizeProductSubcategories(current.subcategories.filter(s => categories.some(c => c.toLowerCase() === s.category.toLowerCase())), categories);
        const discountPercent = input.discountPercent === undefined ? current.discountPercent : this.normalizeDiscountPercent(input.discountPercent);
        const fiscalTaxLabel = this.normalizeFiscalTaxLabel(input.fiscalTaxLabel ?? current.fiscalTaxLabel ?? "");
        const shippingWeightGrams = input.shippingWeightGrams ?? current.shippingWeightGrams;
        const isFeatured = input.isFeatured ?? current.isFeatured;
        const featuredSortOrder = input.featuredSortOrder === undefined
            ? current.featuredSortOrder
            : this.normalizeFeaturedSortOrder(input.featuredSortOrder);

        if (!SKU_PATTERN.test(sku)) throw new HttpError(400, "Invalid SKU.");
        if (!name || name.length > 120) throw new HttpError(400, "Invalid product name.");
        if (!Number.isInteger(shippingWeightGrams) || shippingWeightGrams < 1 || shippingWeightGrams > 31_500) {
            throw new HttpError(400, "Shipping weight must be between 1 and 31500 grams.");
        }

        const description = input.description === undefined ? current.description : input.description?.trim() || null;
        const shortDescription = input.shortDescription === undefined ? current.shortDescription : input.shortDescription?.trim() || null;
        let stock: number | undefined;
        let expectedStock: number | undefined;
        if (input.stock !== undefined) {
            stock = Number(input.stock);
            expectedStock = Number(input.expectedStock);
            if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, "Invalid stock.");
            if (!Number.isInteger(expectedStock) || expectedStock < 0) throw new HttpError(400, "Invalid expected stock.");
        } else if (input.expectedStock !== undefined) {
            throw new HttpError(400, "Expected stock requires a stock change.");
        }

        const result = await this.productRepository.updateDetails(id, {
            sku,
            name,
            price,
            discountPercent,
            description,
            shortDescription,
            image: current.image,
            shippingWeightGrams,
            category,
            categories,
            fiscalTaxLabel,
            isFeatured,
            subcategories,
            featuredSortOrder,
            stock,
            expectedStock
        });
        if (result === "not_found") throw new HttpError(404, "Product not found.");
        if (result === "stock_conflict") {
            throw new HttpError(409, "Lager se promenio od otvaranja editora. Osveži proizvod i ponovi izmenu zalihe.");
        }
        return this.getById(id, true);
    }

    public async updateStock(id: number, stock: number, expectedStock: number): Promise<void> {
        this.validateId(id);
        if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, "Invalid stock.");
        if (!Number.isInteger(expectedStock) || expectedStock < 0) throw new HttpError(400, "Invalid expected stock.");
        const result = await this.productRepository.updateStock(id, stock, expectedStock);
        if (result === "not_found") throw new HttpError(404, "Product not found.");
        if (result === "stock_conflict") {
            throw new HttpError(409, "Lager se promenio od otvaranja editora. Osveži proizvod i ponovi izmenu zalihe.");
        }
    }

    public async setCategories(id: number, categories: string[]): Promise<Product> {
        this.validateId(id);
        await this.getById(id, true);
        const normalized = this.normalizeCategories(categories);
        await this.productRepository.setCategories(id, normalized);
        return this.getById(id, true);
    }

    public async listSubcategories(): Promise<ProductSubcategory[]> {
        return this.productRepository.listSubcategories();
    }

    public async createVariant(id: number, input: CreateProductVariantInput): Promise<ProductVariant> {
        this.validateId(id);
        await this.getById(id, true);
        const normalized = this.normalizeVariant(input, false);
        return this.productRepository.createVariant(id, normalized as CreateProductVariantInput);
    }

    public async updateVariant(id: number, variantId: number, input: UpdateProductVariantInput): Promise<Product> {
        this.validateId(id);
        this.validateId(variantId);
        const normalized = this.normalizeVariant(input, true);
        const result = await this.productRepository.updateVariant(id, variantId, normalized);
        if (result === "not_found") throw new HttpError(404, "Product variant not found.");
        if (result === "stock_conflict") {
            throw new HttpError(409, "Lager varijante se promenio od otvaranja editora. Osveži proizvod i ponovi izmenu zalihe.");
        }
        return this.getById(id, true);
    }

    public async deactivateVariant(id: number, variantId: number): Promise<void> {
        this.validateId(id);
        this.validateId(variantId);
        const updated = await this.productRepository.deactivateVariant(id, variantId);
        if (!updated) throw new HttpError(404, "Product variant not found.");
    }


    public async removePermanently(id: number): Promise<void> {
        this.validateId(id);
        const result = await this.productRepository.hardDelete(id);
        if (result === "not_found") {
            throw new HttpError(404, "Product not found.");
        }
        if (result === "referenced") {
            throw new HttpError(
                409,
                "Proizvod se nalazi u postojećoj porudžbini ili rezervaciji. Deaktiviraj ga umesto trajnog brisanja."
            );
        }
    }

    public async deactivate(id: number): Promise<void> {
        this.validateId(id);
        const updated = await this.productRepository.deactivate(id);
        if (!updated) throw new HttpError(404, "Product not found.");
    }

    private normalizeFeaturedSortOrder(value: number | undefined): number {
        if (value === undefined) return 0;
        const normalized = Number(value);
        if (!Number.isInteger(normalized) || normalized < 0 || normalized > 10_000) {
            throw new HttpError(400, "Featured sort order must be an integer from 0 to 10000.");
        }
        return normalized;
    }

    private normalizeCategories(values: string[]): string[] {
        if (!Array.isArray(values)) throw new HttpError(400, "Categories must be an array.");
        const categories = Array.from(new Set(values.map((value) => String(value).trim()).filter(Boolean)));
        if (!categories.length) throw new HttpError(400, "At least one product category is required.");
        if (categories.length > 12) throw new HttpError(400, "A product can have at most 12 categories.");
        if (categories.some((value) => value.length > 80)) throw new HttpError(400, "Invalid product category.");
        return categories;
    }

    private normalizeVariant(input: CreateProductVariantInput | UpdateProductVariantInput, partial: boolean): CreateProductVariantInput | UpdateProductVariantInput {
        const output: UpdateProductVariantInput = {};
        if (!partial || input.sku !== undefined) {
            const sku = String(input.sku ?? "").trim().toUpperCase();
            if (!SKU_PATTERN.test(sku)) throw new HttpError(400, "Invalid variant SKU.");
            output.sku = sku;
        }
        if (!partial || input.aroma !== undefined) output.aroma = this.normalizeVariantText(input.aroma, "aroma");
        if (!partial || input.size !== undefined) output.size = this.normalizeVariantText(input.size, "size");
        if (!partial || input.packageLabel !== undefined) output.packageLabel = this.normalizeVariantText(input.packageLabel, "package");
        if (!partial || input.price !== undefined) output.price = this.normalizeMoney(String(input.price ?? ""));
        if (!partial || input.stock !== undefined) {
            const stock = Number(input.stock);
            if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, "Invalid variant stock.");
            output.stock = stock;
            if (partial) {
                const rawExpectedStock = "expectedStock" in input ? input.expectedStock : undefined;
                const expectedStock = Number(rawExpectedStock);
                if (!Number.isInteger(expectedStock) || expectedStock < 0) throw new HttpError(400, "Invalid expected variant stock.");
                output.expectedStock = expectedStock;
            }
        } else if (partial && "expectedStock" in input && input.expectedStock !== undefined) {
            throw new HttpError(400, "Expected variant stock requires a stock change.");
        }
        if (input.sortOrder !== undefined) {
            if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > 10_000) throw new HttpError(400, "Invalid variant sort order.");
            output.sortOrder = input.sortOrder;
        }
        if (input.isActive !== undefined) output.isActive = Boolean(input.isActive);
        if (!partial && !output.aroma && !output.size && !output.packageLabel) {
            throw new HttpError(400, "Variant must define aroma, size or package.");
        }
        return output as CreateProductVariantInput | UpdateProductVariantInput;
    }

    private normalizeVariantText(value: string | null | undefined, label: string): string | null {
        const normalized = value === null ? null : String(value ?? "").trim() || null;
        if (normalized && normalized.length > 80) throw new HttpError(400, `Invalid variant ${label}.`);
        return normalized;
    }

    private normalizeFiscalTaxLabel(value: string): string {
        const normalized = String(value ?? "").trim();
        if (!FISCAL_TAX_LABEL_PATTERN.test(normalized)) throw new HttpError(400, "A valid fiscal tax label is required for every product.");
        return normalized;
    }

    private normalizeDiscountPercent(value: number | undefined): number {
        const normalized = Number(value ?? 0);
        if (!Number.isInteger(normalized) || normalized < 0 || normalized > 100) {
            throw new HttpError(400, "Discount percent must be an integer from 0 to 100.");
        }
        return normalized;
    }

    private normalizeMoney(value: string): string {
        const normalized = String(value).trim().replace(",", ".");
        if (!MONEY_PATTERN.test(normalized)) throw new HttpError(400, "Invalid price.");
        const [whole, fraction = ""] = normalized.split(".");
        return `${whole}.${fraction.padEnd(2, "0")}`;
    }

    private validateId(id: number): void {
        if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "Invalid id.");
    }

    private pagination(page: number, pageSize: number): { limit: number; offset: number } {
        if (!Number.isInteger(page) || page < 1) throw new HttpError(400, "Invalid page.");
        if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new HttpError(400, "pageSize must be between 1 and 100.");
        return { limit: pageSize, offset: (page - 1) * pageSize };
    }
}

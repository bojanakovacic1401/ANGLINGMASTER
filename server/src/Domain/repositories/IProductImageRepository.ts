export type ProductImageRecord = {
    id: number;
    productId: number;
    storageKey: string | null;
    imageUrl: string;
    contentType: string | null;
    sizeBytes: number | null;
    altText: string;
    sortOrder: number;
    displayTheme: "light" | "dark" | "shared" | "featured";
    createdAt: Date;
    updatedAt: Date;
};

export type CreateProductImageRecord = {
    productId: number;
    storageKey: string;
    imageUrl: string;
    contentType: string;
    sizeBytes: number;
    altText: string;
    sortOrder: number;
    displayTheme: "light" | "dark" | "shared" | "featured";
};

export interface IProductImageRepository {
    add(input: CreateProductImageRecord): Promise<ProductImageRecord>;
    list(productId: number): Promise<ProductImageRecord[]>;
    listMany(productIds: number[]): Promise<ProductImageRecord[]>;
    findById(imageId: number): Promise<ProductImageRecord | null>;
    count(productId: number): Promise<number>;
    updateMetadata(
        productId: number,
        imageId: number,
        altText: string,
        sortOrder: number
    ): Promise<ProductImageRecord | null>;
    remove(productId: number, imageId: number): Promise<ProductImageRecord | null>;
    refreshProductCover(productId: number): Promise<void>;
}

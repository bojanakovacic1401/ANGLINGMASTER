export type ProductImageRecord = { id: number; productId: number; imageUrl: string; altText: string; sortOrder: number };
export interface IProductImageRepository {
    add(productId: number, imageUrl: string, altText: string, sortOrder: number): Promise<ProductImageRecord>;
    list(productId: number): Promise<ProductImageRecord[]>;
    remove(imageId: number): Promise<boolean>;
}

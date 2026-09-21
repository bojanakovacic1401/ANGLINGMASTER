export type ProductImageUploadIntent = {
    uploadUrl: string;
    fields: Record<string, string>;
    tempKey: string;
    expiresAt: Date;
};

export type FinalizedProductImage = {
    storageKey: string;
    publicUrl: string;
    contentType: string;
    contentLength: number;
};

export interface IStorageProvider {
    readonly name: string;

    createProductImageUpload(input: {
        contentType: string;
        contentLength: number;
        expiresInSeconds: number;
    }): Promise<ProductImageUploadIntent>;

    promoteProductImage(input: {
        tempKey: string;
        finalKey: string;
        expectedContentType: string;
        expectedContentLength: number;
    }): Promise<FinalizedProductImage>;

    deleteObject(storageKey: string): Promise<void>;
}

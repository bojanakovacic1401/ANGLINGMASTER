import { env } from "../../config/env";
import {
    FinalizedProductImage,
    IStorageProvider,
    ProductImageUploadIntent
} from "./IStorageProvider";
import { S3StorageProvider } from "./S3StorageProvider";

class DisabledStorageProvider implements IStorageProvider {
    public readonly name = "disabled";

    public async createProductImageUpload(): Promise<ProductImageUploadIntent> {
        throw new Error(
            "Product image storage is disabled. Configure STORAGE_PROVIDER=s3."
        );
    }

    public async promoteProductImage(): Promise<FinalizedProductImage> {
        throw new Error(
            "Product image storage is disabled. Configure STORAGE_PROVIDER=s3."
        );
    }

    public async deleteObject(): Promise<void> {
        throw new Error(
            "Product image storage is disabled. Configure STORAGE_PROVIDER=s3."
        );
    }
}

export function createStorageProvider(): IStorageProvider {
    if (env.STORAGE_PROVIDER === "s3") {
        return new S3StorageProvider();
    }

    return new DisabledStorageProvider();
}

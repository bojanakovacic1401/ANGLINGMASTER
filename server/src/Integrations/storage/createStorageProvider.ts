import { env } from "../../config/env";
import {
    FinalizedProductImage,
    IStorageProvider,
    ProductImageUploadIntent
} from "./IStorageProvider";
import { LocalStorageProvider } from "./LocalStorageProvider";
import { S3StorageProvider } from "./S3StorageProvider";

class DisabledStorageProvider implements IStorageProvider {
    public readonly name = "disabled";

    public async createProductImageUpload(): Promise<ProductImageUploadIntent> {
        throw new Error(
            "Product image storage is disabled. Configure STORAGE_PROVIDER=local for development or STORAGE_PROVIDER=s3 for object storage."
        );
    }

    public async promoteProductImage(): Promise<FinalizedProductImage> {
        throw new Error(
            "Product image storage is disabled. Configure STORAGE_PROVIDER=local for development or STORAGE_PROVIDER=s3 for object storage."
        );
    }

    public async deleteObject(): Promise<void> {
        throw new Error(
            "Product image storage is disabled. Configure STORAGE_PROVIDER=local for development or STORAGE_PROVIDER=s3 for object storage."
        );
    }
}

export function createStorageProvider(): IStorageProvider {
    if (env.STORAGE_PROVIDER === "s3") {
        return new S3StorageProvider();
    }

    if (
        env.STORAGE_PROVIDER === "local" ||
        (env.NODE_ENV === "development" && env.STORAGE_PROVIDER === "disabled")
    ) {
        return new LocalStorageProvider();
    }

    return new DisabledStorageProvider();
}

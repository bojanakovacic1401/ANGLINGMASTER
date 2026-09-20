import { IStorageProvider } from "./IStorageProvider";

class UnconfiguredStorageProvider implements IStorageProvider {
    public async createProductImageUpload(): Promise<never> {
        throw new Error("Object-storage adapter is not configured. Add an S3-compatible/CDN adapter before production.");
    }
}

export function createStorageProvider(): IStorageProvider {
    return new UnconfiguredStorageProvider();
}

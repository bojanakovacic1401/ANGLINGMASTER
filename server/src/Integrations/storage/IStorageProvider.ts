export interface IStorageProvider {
    createProductImageUpload(input: { fileName: string; contentType: string; contentLength: number }): Promise<{ uploadUrl: string; publicUrl: string; expiresAt: Date }>;
}

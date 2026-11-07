/** Expected rejection of untrusted image bytes, not a disk/provider outage. */
export class ImageContentError extends Error {
    constructor(message = "Invalid product image.", public readonly statusCode: 400 | 409 = 400) {
        super(message);
        this.name = "ImageContentError";
    }
}

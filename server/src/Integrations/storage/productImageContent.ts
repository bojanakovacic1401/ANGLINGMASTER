import sharp from "sharp";
import { env } from "../../config/env";
import { ImageContentError } from "../../Domain/errors/ImageContentError";

export async function encodeProductImage(bytes: Buffer, contentType: string): Promise<Buffer> {
    const magic = contentType === "image/png"
        ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : contentType === "image/jpeg"
            ? bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
            : contentType === "image/webp" && bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    if (!magic || bytes.length < 1 || bytes.length > env.PRODUCT_IMAGE_MAX_BYTES) throw new ImageContentError();
    let encoded: Buffer;
    try {
        const options = { failOn: "error" as const, limitInputPixels: env.PRODUCT_IMAGE_MAX_PIXELS, animated: false };
        const metadata = await sharp(bytes, options).metadata();
        const width = metadata.width ?? 0, height = metadata.height ?? 0;
        if (!width || !height || (metadata.pages ?? 1) > 1 || width > env.PRODUCT_IMAGE_MAX_WIDTH ||
            height > env.PRODUCT_IMAGE_MAX_HEIGHT || width * height > env.PRODUCT_IMAGE_MAX_PIXELS) {
            throw new ImageContentError("Product image dimensions are not supported.");
        }
        // Re-encoding strips untrusted metadata. No filesystem or network work
        // is inside this decode boundary: infrastructure failures remain 5xx.
        const result = await sharp(bytes, options).rotate()
            .webp({ quality: env.PRODUCT_IMAGE_WEBP_QUALITY, effort: 4 })
            .toBuffer({ resolveWithObject: true });
        if (!result.info.width || !result.info.height ||
            result.info.width > env.PRODUCT_IMAGE_MAX_WIDTH || result.info.height > env.PRODUCT_IMAGE_MAX_HEIGHT) {
            throw new ImageContentError("Encoded product image dimensions are not supported.");
        }
        encoded = result.data;
    } catch (error) {
        if (error instanceof ImageContentError) throw error;
        // Native resource exhaustion is operational, not bad user content.
        if (/out of memory|unable to allocate|ENOMEM/i.test(String(error))) throw error;
        throw new ImageContentError("Product image cannot be decoded.");
    }
    if (!encoded.length || encoded.length > env.PRODUCT_IMAGE_MAX_BYTES) throw new ImageContentError("Encoded product image is too large.");
    return encoded;
}

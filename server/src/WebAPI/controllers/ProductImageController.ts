import {
    NextFunction,
    Request,
    Response
} from "express";
import { ProductImageService } from "../../Services/ProductImageService";
import { HttpError } from "../../Middleware/errorMiddleware";

function parseRouteId(value: string | string[] | undefined, label: string): number {
    if (!value || Array.isArray(value)) {
        throw new HttpError(400, `Invalid ${label}.`);
    }

    const id = Number(value);

    if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, `Invalid ${label}.`);
    }

    return id;
}

export class ProductImageController {
    public constructor(private service: ProductImageService) {}

    public list = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const productId = parseRouteId(req.params.id, "product id");
            const images = await this.service.list(productId);
            res.status(200).json({ images });
        } catch (error) {
            next(error);
        }
    };

    public listBatch = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const rawIds = req.query.ids;

            if (typeof rawIds !== "string") {
                throw new HttpError(400, "Product ids are required.");
            }

            const parts = rawIds.split(",");
            // Whitespace around decimal components is accepted for compatibility;
            // coercible numeric forms and dropped malformed members are not.
            if (parts.some(part => !/^[0-9]+$/.test(part.trim()) ||
                !Number.isSafeInteger(Number(part.trim())) || Number(part.trim()) < 1 || Number(part.trim()) > 4_294_967_295)) {
                throw new HttpError(400, "Every product id must be a positive decimal integer.");
            }
            const ids = [...new Set(parts.map(part => Number(part.trim())))];

            if (ids.length === 0 || ids.length > 100) {
                throw new HttpError(400, "Between 1 and 100 product ids are required.");
            }

            const imagesByProduct = await this.service.listMany(ids);
            res.status(200).json({ imagesByProduct });
        } catch (error) {
            next(error);
        }
    };

    public createUploadIntent = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const productId = parseRouteId(req.params.id, "product id");
            const upload = await this.service.createUploadIntent(
                productId,
                {
                    contentType: req.body?.contentType,
                    contentLength: Number(req.body?.contentLength),
                    replaceImageId:
                        req.body?.replaceImageId === undefined
                            ? undefined
                            : Number(req.body.replaceImageId)
                }
            );

            res.status(201).json({ upload });
        } catch (error) {
            next(error);
        }
    };

    public finalizeUpload = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const productId = parseRouteId(req.params.id, "product id");
            const image = await this.service.finalizeUpload(productId, {
                uploadToken: req.body?.uploadToken,
                altText: req.body?.altText,
                sortOrder:
                    req.body?.sortOrder === undefined
                        ? undefined
                        : Number(req.body.sortOrder),
                theme: req.body?.theme
            });

            res.status(201).json({ image });
        } catch (error) {
            next(error);
        }
    };

    public updateMetadata = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const productId = parseRouteId(req.params.id, "product id");
            const imageId = parseRouteId(req.params.imageId, "image id");

            const image = await this.service.updateMetadata(
                productId,
                imageId,
                {
                    altText: req.body?.altText,
                    sortOrder:
                        req.body?.sortOrder === undefined
                            ? undefined
                            : Number(req.body.sortOrder)
                }
            );

            res.status(200).json({ image });
        } catch (error) {
            next(error);
        }
    };

    public remove = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const productId = parseRouteId(req.params.id, "product id");
            const imageId = parseRouteId(req.params.imageId, "image id");

            await this.service.remove(productId, imageId);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };
}

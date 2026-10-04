import { NextFunction, Request, Response } from "express";
import { ProductService } from "../../Services/ProductService";
import { ProductImageService } from "../../Services/ProductImageService";
import { HttpError } from "../../Middleware/errorMiddleware";

function singleParam(
    value: string | string[] | undefined,
    label: string
): string {
    if (!value || Array.isArray(value)) {
        throw new HttpError(400, `Invalid ${label}.`);
    }

    return value;
}

import { WholesaleService } from "../../Services/WholesaleService";

export class ProductController {
    public constructor(
        private productService: ProductService,
        private productImageService: ProductImageService,
        private wholesale: WholesaleService
    ) {}

    public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const page = Number(req.query.page ?? 1);
            const pageSize = Number(req.query.pageSize ?? 30);
            const products = await this.productService.getAll(page, pageSize);
            res.setHeader("Cache-Control", "private, no-store");
            res.status(200).json({ products: await this.wholesale.catalog(products, req.user?.id ?? null), page, pageSize });
        } catch (error) {
            next(error);
        }
    };

    public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            const product = await this.productService.getById(id);
            res.setHeader("Cache-Control", "private, no-store");
            res.status(200).json({ product: (await this.wholesale.catalog([product], req.user?.id ?? null))[0] });
        } catch (error) {
            next(error);
        }
    };

    public search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const query = String(req.query.q ?? "");
            const products = await this.productService.search(query);
            res.setHeader("Cache-Control", "private, no-store");
            res.status(200).json({ products: await this.wholesale.catalog(products, req.user?.id ?? null) });
        } catch (error) {
            next(error);
        }
    };

    public byCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const category = singleParam(req.params.category, "category");
            const products = await this.productService.getByCategory(category);
            res.setHeader("Cache-Control", "private, no-store");
            res.status(200).json({ products: await this.wholesale.catalog(products, req.user?.id ?? null) });
        } catch (error) {
            next(error);
        }
    };

    public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const product = await this.productService.create(req.body);
            res.status(201).json({ product });
        } catch (error) {
            next(error);
        }
    };

    public updateDetails = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            const product = await this.productService.updateDetails(
                id,
                req.body
            );
            res.status(200).json({ product });
        } catch (error) {
            next(error);
        }
    };

    public updateStock = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            await this.productService.updateStock(
                id,
                Number(req.body.stock),
                Number(req.body.expectedStock)
            );
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };


    public setCategories = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            const product = await this.productService.setCategories(id, req.body.categories);
            res.status(200).json({ product });
        } catch (error) {
            next(error);
        }
    };

    public createVariant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            const variant = await this.productService.createVariant(id, req.body);
            res.status(201).json({ variant });
        } catch (error) {
            next(error);
        }
    };

    public updateVariant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            const variantId = Number(singleParam(req.params.variantId, "variant id"));
            const product = await this.productService.updateVariant(id, variantId, req.body);
            res.status(200).json({ product });
        } catch (error) {
            next(error);
        }
    };

    public deactivateVariant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            const variantId = Number(singleParam(req.params.variantId, "variant id"));
            await this.productService.deactivateVariant(id, variantId);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public listSubcategories = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
        try { res.json({ subcategories: await this.productService.listSubcategories() }); }
        catch (error) { next(error); }
    };


    public removePermanently = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            const storageKeys = await this.productImageService.storageKeysForProduct(id);
            await this.productService.removePermanently(id);
            await this.productImageService.removeStorageKeys(storageKeys);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public deactivate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const id = Number(singleParam(req.params.id, "product id"));
            await this.productService.deactivate(id);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };
}

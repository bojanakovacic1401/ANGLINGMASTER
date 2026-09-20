import {
    NextFunction,
    Request,
    Response
} from "express";

import { ProductService } from "../../Services/ProductService";
import { HttpError } from "../../Middleware/errorMiddleware";

export class ProductController {
    public constructor(
        private productService: ProductService
    ) {}

    public list = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const page =
                Number(req.query.page ?? 1);

            const pageSize =
                Number(req.query.pageSize ?? 30);

            const products =
                await this.productService.getAll(
                    page,
                    pageSize
                );

            res.status(200).json({
                products,
                page,
                pageSize
            });

        } catch (error) {
            next(error);
        }
    };

    public getById = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id =
                Number(req.params.id);

            const product =
                await this.productService.getById(id);

            res.status(200).json({
                product
            });

        } catch (error) {
            next(error);
        }
    };

    public search = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const query =
                String(req.query.q ?? "");

            const products =
                await this.productService.search(query);

            res.status(200).json({
                products
            });

        } catch (error) {
            next(error);
        }
    };

    public byCategory = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const rawCategory =
                req.params.category;

            if (
                !rawCategory ||
                Array.isArray(rawCategory)
            ) {
                throw new HttpError(
                    400,
                    "Invalid category."
                );
            }

            const products =
                await this.productService.getByCategory(
                    rawCategory
                );

            res.status(200).json({
                products
            });

        } catch (error) {
            next(error);
        }
    };

    public create = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const product =
                await this.productService.create(
                    req.body
                );

            res.status(201).json({
                product
            });

        } catch (error) {
            next(error);
        }
    };

    public updateDetails = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id =
                Number(req.params.id);

            const product =
                await this.productService.updateDetails(
                    id,
                    req.body
                );

            res.status(200).json({
                product
            });

        } catch (error) {
            next(error);
        }
    };

    public updateStock = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id =
                Number(req.params.id);

            const stock =
                Number(req.body.stock);

            await this.productService.updateStock(
                id,
                stock
            );

            res.status(204).send();

        } catch (error) {
            next(error);
        }
    };

    public deactivate = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id =
                Number(req.params.id);

            await this.productService.deactivate(
                id
            );

            res.status(204).send();

        } catch (error) {
            next(error);
        }
    };
}
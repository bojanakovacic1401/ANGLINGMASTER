import { NextFunction, Request, Response } from "express";
import { ProductService } from "../../Services/ProductService";

export class ProductController {
    public constructor(private productService: ProductService) {}

    public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const page = Number(req.query.page ?? 1);
            const pageSize = Number(req.query.pageSize ?? 30);
            const products = await this.productService.getAll(page, pageSize);
            res.status(200).json({ products, page, pageSize });
        } catch (error) {
            next(error);
        }
    };

    public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const product = await this.productService.getById(Number(req.params.id));
            res.status(200).json({ product });
        } catch (error) {
            next(error);
        }
    };

    public search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const query = String(req.query.q ?? "");
            const products = await this.productService.search(query);
            res.status(200).json({ products });
        } catch (error) {
            next(error);
        }
    };

    public byCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const products = await this.productService.getByCategory(req.params.category);
            res.status(200).json({ products });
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
            const product = await this.productService.updateDetails(
                Number(req.params.id),
                req.body
            );
            res.status(200).json({ product });
        } catch (error) {
            next(error);
        }
    };

    public updateStock = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            await this.productService.updateStock(
                Number(req.params.id),
                Number(req.body.stock)
            );
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public deactivate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            await this.productService.deactivate(Number(req.params.id));
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };
}

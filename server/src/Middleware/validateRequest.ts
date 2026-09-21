import {
    NextFunction,
    Request,
    Response
} from "express";

export type ValidationLocation =
    | "body"
    | "params"
    | "query"
    | "headers";

export type ValidationIssue = {
    location: ValidationLocation;
    path: string;
    message: string;
};

export type RequestValidator = (
    req: Request
) => ValidationIssue[];

export class RequestValidationError extends Error {
    public readonly statusCode = 400;

    public constructor(
        public readonly issues: ValidationIssue[]
    ) {
        super("Request validation failed.");
        this.name = "RequestValidationError";
    }
}

export function validateRequest(
    validator: RequestValidator
): (req: Request, res: Response, next: NextFunction) => void {
    return (
        req: Request,
        _res: Response,
        next: NextFunction
    ): void => {
        try {
            const issues = validator(req);

            if (issues.length > 0) {
                throw new RequestValidationError(issues);
            }

            next();
        } catch (error) {
            next(error);
        }
    };
}

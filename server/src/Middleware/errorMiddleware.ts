import { ImageContentError } from "../Domain/errors/ImageContentError";
import { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { RequestValidationError } from "./validateRequest";

export class HttpError extends Error {
    public constructor(
        public statusCode: number,
        message: string
    ) {
        super(message);
        this.name = "HttpError";
    }
}

export function notFoundHandler(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    next(
        new HttpError(
            404,
            `Route not found: ${req.method} ${req.originalUrl}`
        )
    );
}

export function errorHandler(
    error: Error | HttpError | RequestValidationError,
    req: Request,
    res: Response,
    _next: NextFunction
): void {
    if (error instanceof ImageContentError) {
        res.status(error.statusCode).json({ message: error.message, requestId: req.requestId ?? null });
        return;
    }
    if (error instanceof RequestValidationError) {
        res.status(400).json({
            message: "Request validation failed.",
            requestId: req.requestId ?? null,
            errors: error.issues
        });
        return;
    }

    const parser = error as Error & { type?: string; status?: number };
    const parserStatuses: Record<string, number> = {
        "entity.parse.failed": 400, "entity.too.large": 413,
        "encoding.unsupported": 415, "charset.unsupported": 415,
        "request.aborted": 400, "request.size.invalid": 400
    };
    const parserStatus = parser.type ? parserStatuses[parser.type] : undefined;
    if (parserStatus) {
        console.warn(`[requestId=${req.requestId ?? "unknown"}] rejected body: ${parser.type}`);
        res.status(parserStatus).json({
            message: parserStatus === 413 ? "Request body is too large." : parserStatus === 415 ? "Unsupported request encoding." : "Invalid JSON body.",
            requestId: req.requestId ?? null
        });
        return;
    }

    let statusCode = error instanceof HttpError
        ? error.statusCode
        : 500;

    let message = error.message || "Internal server error.";

    const databaseCode = (error as { code?: string }).code;

    if (databaseCode === "ER_DUP_ENTRY") {
        statusCode = 409;
        message = "A record with the same unique value already exists.";
    } else if (
        databaseCode === "ER_CHECK_CONSTRAINT_VIOLATED" ||
        databaseCode === "ER_NO_REFERENCED_ROW_2"
    ) {
        statusCode = 400;
        message = "The submitted data is invalid.";
    }

    console.error(
        `[requestId=${req.requestId ?? "unknown"}]`,
        error
    );

    if (statusCode >= 500 && env.NODE_ENV === "production") {
        message = "Internal server error.";
    }

    res.status(statusCode).json({
        message,
        requestId: req.requestId ?? null
    });
}

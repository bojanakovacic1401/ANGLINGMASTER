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

function safeRequestPath(req: Request): string {
    return req.path
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .slice(0, 500);
}

export function notFoundHandler(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    next(
        new HttpError(
            404,
            `Route not found: ${req.method} ${safeRequestPath(req)}`
        )
    );
}

export function errorHandler(
    error: Error | HttpError | RequestValidationError,
    req: Request,
    res: Response,
    _next: NextFunction
): void {
    if (error instanceof RequestValidationError) {
        res.status(400).json({
            message: "Request validation failed.",
            requestId: req.requestId ?? null,
            errors: error.issues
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

    if (env.NODE_ENV === "production") {
        console.error(
            JSON.stringify({
                level: "error",
                requestId: req.requestId ?? null,
                method: req.method,
                path: safeRequestPath(req),
                statusCode,
                errorName: error.name,
                errorCode: databaseCode ?? null
            })
        );
    } else {
        console.error(
            `[requestId=${req.requestId ?? "unknown"}]`,
            error
        );
    }

    if (statusCode >= 500 && env.NODE_ENV === "production") {
        message = "Internal server error.";
    }

    res.status(statusCode).json({
        message,
        requestId: req.requestId ?? null
    });
}

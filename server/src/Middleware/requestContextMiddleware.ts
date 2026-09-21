import { randomUUID } from "crypto";
import {
    NextFunction,
    Request,
    Response
} from "express";

export function requestContextMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    const requestId = randomUUID();

    req.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);

    next();
}

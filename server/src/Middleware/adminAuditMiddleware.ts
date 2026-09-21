import {
    NextFunction,
    Request,
    Response
} from "express";
import { UserRole } from "../Domain/enums/UserRole";
import { IAuditRepository } from "../Domain/repositories/IAuditRepository";

const READ_ONLY_METHODS = new Set([
    "GET",
    "HEAD",
    "OPTIONS"
]);

export function createAdminAuditMiddleware(
    audit: IAuditRepository
) {
    return (
        req: Request,
        res: Response,
        next: NextFunction
    ): void => {
        res.on("finish", () => {
            if (
                READ_ONLY_METHODS.has(req.method.toUpperCase()) ||
                !req.user ||
                req.user.role !== UserRole.ADMIN
            ) {
                return;
            }

            const path = req.originalUrl
                .split("?", 1)[0]
                .slice(0, 500);

            void audit.create({
                actorUserId: req.user.id,
                action: "admin.http_mutation",
                entityType: "http_request",
                entityId: null,
                requestId: req.requestId ?? null,
                ipAddress: req.ip?.slice(0, 64) ?? null,
                metadata: {
                    method: req.method,
                    path,
                    statusCode: res.statusCode
                }
            }).catch((error) => {
                console.error(
                    "Failed to write admin HTTP audit log",
                    error
                );
            });
        });

        next();
    };
}

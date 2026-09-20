import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { UserRole } from "../Domain/enums/UserRole";
import { HttpError } from "./errorMiddleware";
import { env } from "../config/env";
import { ACCESS_COOKIE_NAME, readCookie } from "../utils/cookies";

type AuthPayload = JwtPayload & {
    userId: number;
    role: UserRole;
    mfaEnabled: boolean;
};

export function requireAuth(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    try {
        const cookieToken = readCookie(
            req.headers.cookie,
            ACCESS_COOKIE_NAME
        );

        const authHeader = req.headers.authorization;
        const bearerToken = authHeader?.startsWith("Bearer ")
            ? authHeader.slice(7).trim()
            : null;

        const token = cookieToken ?? bearerToken;

        if (!token) {
            throw new HttpError(401, "Authentication required.");
        }

        const payload = jwt.verify(
            token,
            env.JWT_SECRET,
            {
                issuer: "anglingmaster-api",
                audience: "anglingmaster-web"
            }
        ) as AuthPayload;

        if (
            !Number.isInteger(payload.userId) ||
            !Object.values(UserRole).includes(payload.role) ||
            typeof payload.mfaEnabled !== "boolean"
        ) {
            throw new HttpError(
                401,
                "Invalid authentication token."
            );
        }

        req.user = {
            id: payload.userId,
            role: payload.role,
            mfaEnabled: payload.mfaEnabled
        };

        next();
    } catch (error) {
        if (error instanceof HttpError) {
            next(error);
            return;
        }

        next(
            new HttpError(
                401,
                "Invalid or expired authentication token."
            )
        );
    }
}

export function requireAdmin(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    if (!req.user) {
        next(
            new HttpError(
                401,
                "Authentication required."
            )
        );
        return;
    }

    if (req.user.role !== UserRole.ADMIN) {
        next(
            new HttpError(
                403,
                "Admin access required."
            )
        );
        return;
    }

    if (!req.user.mfaEnabled) {
        next(
            new HttpError(
                403,
                "Admin MFA is required."
            )
        );
        return;
    }

    next();
}

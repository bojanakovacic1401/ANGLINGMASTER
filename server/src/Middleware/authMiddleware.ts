import {
    NextFunction,
    Request,
    Response
} from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { RowDataPacket } from "mysql2/promise";
import { UserRole } from "../Domain/enums/UserRole";
import { HttpError } from "./errorMiddleware";
import { env } from "../config/env";
import { db } from "../config/db";
import {
    ACCESS_COOKIE_NAME,
    readCookie
} from "../utils/cookies";

type AuthPayload = JwtPayload & {
    userId: number;
    role: UserRole;
    mfaEnabled: boolean;
    sessionId: string;
};

type AdminStateRow = RowDataPacket & {
    role: UserRole;
    is_active: number | boolean;
    mfa_enabled: number | boolean;
    session_id: string | null;
    revoked_at: Date | null;
    expires_at: Date | null;
};

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;


export function optionalAuth(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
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
        next();
        return;
    }

    try {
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
            typeof payload.mfaEnabled !== "boolean" ||
            typeof payload.sessionId !== "string" ||
            !UUID_PATTERN.test(payload.sessionId)
        ) {
            next();
            return;
        }

        req.user = {
            id: payload.userId,
            role: payload.role,
            mfaEnabled: payload.mfaEnabled,
            sessionId: payload.sessionId
        };
    } catch {
        // Checkout is intentionally available to guests. An expired or invalid
        // shopper token is ignored here instead of blocking a legitimate order.
    }

    next();
}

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
            throw new HttpError(
                401,
                "Authentication required."
            );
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
            typeof payload.mfaEnabled !== "boolean" ||
            typeof payload.sessionId !== "string" ||
            !UUID_PATTERN.test(payload.sessionId)
        ) {
            throw new HttpError(
                401,
                "Invalid authentication token."
            );
        }

        req.user = {
            id: payload.userId,
            role: payload.role,
            mfaEnabled: payload.mfaEnabled,
            sessionId: payload.sessionId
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

/**
 * Admin requests are intentionally revalidated against MySQL.
 *
 * Normal access tokens are short-lived and stateless, but high-impact admin
 * actions must stop immediately after a role change, account deactivation,
 * MFA disable, or session revocation. This live check prevents a stale JWT
 * from retaining admin power for the remainder of its 15-minute lifetime.
 */
export async function requireAdmin(
    req: Request,
    _res: Response,
    next: NextFunction
): Promise<void> {
    try {
        if (!req.user) {
            throw new HttpError(
                401,
                "Authentication required."
            );
        }

        if (req.user.role !== UserRole.ADMIN) {
            throw new HttpError(
                403,
                "Admin access required."
            );
        }

        if (!req.user.mfaEnabled) {
            throw new HttpError(
                403,
                "Admin MFA is required."
            );
        }

        const [rows] = await db.query<AdminStateRow[]>(
            `SELECT
                u.role,
                u.is_active,
                u.mfa_enabled,
                s.session_id,
                s.revoked_at,
                s.expires_at
             FROM users u
             LEFT JOIN user_sessions s
                ON s.session_id = ?
               AND s.user_id = u.user_id
             WHERE u.user_id = ?
             LIMIT 1`,
            [req.user.sessionId, req.user.id]
        );

        const state = rows[0];

        if (!state || !Boolean(state.is_active)) {
            throw new HttpError(
                401,
                "Admin account is not available."
            );
        }

        if (
            !state.session_id ||
            state.revoked_at ||
            !state.expires_at ||
            state.expires_at.getTime() <= Date.now()
        ) {
            throw new HttpError(
                401,
                "Admin session is no longer active."
            );
        }

        if (state.role !== UserRole.ADMIN) {
            throw new HttpError(
                403,
                "Admin access required."
            );
        }

        if (!Boolean(state.mfa_enabled)) {
            throw new HttpError(
                403,
                "Admin MFA is required."
            );
        }

        req.user.role = state.role;
        req.user.mfaEnabled = Boolean(state.mfa_enabled);

        next();
    } catch (error) {
        if (error instanceof HttpError) {
            next(error);
            return;
        }

        next(error);
    }
}

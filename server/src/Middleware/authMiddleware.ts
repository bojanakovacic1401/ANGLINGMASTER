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
    user_auth_version: number;
    session_auth_version: number;
    session_id: string | null;
    revoked_at: Date | null;
    expires_at: Date | null;
};

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;


/** Verify both the signed token and the current account/session state. */
async function authenticateSession(req: Request, optional: boolean): Promise<void> {
    const cookieToken = readCookie(req.headers.cookie, ACCESS_COOKIE_NAME);
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : null;
    if (cookieToken.kind === "invalid" || (cookieToken.kind === "value" && !cookieToken.value)) {
        throw new HttpError(401, "Invalid authentication cookie.");
    }
    const token = cookieToken.kind === "value" ? cookieToken.value : bearerToken;

    if (!token) {
        if (optional) return;
        throw new HttpError(401, "Authentication required.");
    }

    let payload: AuthPayload;
    try {
        payload = jwt.verify(token, env.JWT_SECRET, {
            algorithms: ["HS256"],
            issuer: "anglingmaster-api",
            audience: "anglingmaster-web"
        }) as AuthPayload;
        if (
            !Number.isInteger(payload.userId) || payload.userId < 1 ||
            !Object.values(UserRole).includes(payload.role) ||
            typeof payload.mfaEnabled !== "boolean" ||
            typeof payload.sessionId !== "string" ||
            !UUID_PATTERN.test(payload.sessionId)
        ) {
            throw new Error("Invalid claims");
        }
    } catch {
        throw new HttpError(401, "Invalid or expired authentication token.");
    }

    // Database failures propagate; they must never turn an authenticated
    // checkout into a guest checkout or authorize an unchecked session.
    const [rows] = await db.query<AdminStateRow[]>(
        `SELECT u.role, u.is_active, u.mfa_enabled,
                u.auth_version AS user_auth_version, s.auth_version AS session_auth_version,
                s.session_id, s.revoked_at, s.expires_at
         FROM users u
         LEFT JOIN user_sessions s
           ON s.session_id = ? AND s.user_id = u.user_id
         WHERE u.user_id = ? LIMIT 1`,
        [payload.sessionId, payload.userId]
    );
    const state = rows[0];
    if (
        !state || !Boolean(state.is_active) || !state.session_id ||
        Number(state.user_auth_version) !== Number(state.session_auth_version) ||
        state.revoked_at || !state.expires_at ||
        state.expires_at.getTime() <= Date.now()
    ) {
        throw new HttpError(401, "Account or session is no longer active.");
    }
    // A token issued before a role change must not gain or retain privileges.
    if (state.role !== payload.role) {
        throw new HttpError(401, "Account permissions changed. Sign in again.");
    }
    req.user = {
        id: payload.userId,
        role: state.role,
        mfaEnabled: payload.mfaEnabled && Boolean(state.mfa_enabled),
        sessionId: payload.sessionId
    };
}

export async function optionalAuth(
    req: Request, _res: Response, next: NextFunction
): Promise<void> {
    try {
        await authenticateSession(req, true);
        next();
    } catch (error) {
        next(error);
    }
}

export async function requireAuth(
    req: Request, _res: Response, next: NextFunction
): Promise<void> {
    try {
        await authenticateSession(req, false);
        next();
    } catch (error) {
        next(error);
    }
}

/** Protect every commerce route whose controller permits an admin override.
 * Account/MFA enrollment routes remain accessible without this extra gate.
 */
export async function requireAdminForAdminUser(
    req: Request, res: Response, next: NextFunction
): Promise<void> {
    if (req.user?.role === UserRole.ADMIN) {
        await requireAdmin(req, res, next);
        return;
    }
    next();
}

/** Admin authorization always requires an active session and current MFA. */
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
                u.auth_version AS user_auth_version, s.auth_version AS session_auth_version,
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
            Number(state.user_auth_version) !== Number(state.session_auth_version) ||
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

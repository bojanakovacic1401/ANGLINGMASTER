import { Response } from "express";
import { env } from "../config/env";

export const ACCESS_COOKIE_NAME = "auth_token";
export const REFRESH_COOKIE_NAME = "refresh_token";

export function readCookie(cookieHeader: string | undefined, name: string): string | null {
    if (!cookieHeader) {
        return null;
    }

    for (const part of cookieHeader.split(";")) {
        const [rawKey, ...rawValue] = part.trim().split("=");
        if (rawKey === name) {
            return decodeURIComponent(rawValue.join("="));
        }
    }

    return null;
}

export function setAccessCookie(res: Response, token: string): void {
    res.cookie(ACCESS_COOKIE_NAME, token, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "none",
        path: "/api",
        maxAge: 15 * 60 * 1000
    });
}

export function setRefreshCookie(
    res: Response,
    token: string,
    expiresAt: Date
): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "none",
        path: "/api/auth",
        expires: expiresAt
    });
}

export function clearAuthCookies(res: Response): void {
    const secure = env.NODE_ENV === "production";

    res.clearCookie(ACCESS_COOKIE_NAME, {
        httpOnly: true,
        secure,
        sameSite: "none",
        path: "/api"
    });

    res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure,
        sameSite: "none",
        path: "/api/auth"
    });
}

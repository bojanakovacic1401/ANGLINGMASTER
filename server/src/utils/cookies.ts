import { Response } from "express";
import { env } from "../config/env";

export const ACCESS_COOKIE_NAME = "auth_token";
export const REFRESH_COOKIE_NAME = "refresh_token";
export type CookieValue = { kind: "missing" } | { kind: "invalid" } | { kind: "value"; value: string };
export function readCookie(header: string | undefined, name: string): CookieValue {
    for (const part of header?.split(";") ?? []) {
        const [key, ...value] = part.trim().split("=");
        if (key !== name) continue;
        try { return { kind: "value", value: decodeURIComponent(value.join("=")) }; }
        catch { return { kind: "invalid" }; }
    }
    return { kind: "missing" };
}
// Local same-origin HTTP is supported. Production cross-site deployments keep
// SameSite=None + Secure; set and clear must always use the identical policy.
function policy() {
    const secure = env.NODE_ENV === "production";
    return { httpOnly: true, secure, sameSite: secure ? "none" as const : "lax" as const };
}
export function setAccessCookie(res: Response, token: string): void {
    res.cookie(ACCESS_COOKIE_NAME, token, { ...policy(), path: "/api", maxAge: 15 * 60 * 1000 });
}
export function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
    res.cookie(REFRESH_COOKIE_NAME, token, { ...policy(), path: "/api/auth", expires: expiresAt });
}
export function clearAuthCookies(res: Response): void {
    res.clearCookie(ACCESS_COOKIE_NAME, { ...policy(), path: "/api" });
    res.clearCookie(REFRESH_COOKIE_NAME, { ...policy(), path: "/api/auth" });
}

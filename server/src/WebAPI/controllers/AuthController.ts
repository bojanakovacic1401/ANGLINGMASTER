import {
    NextFunction,
    Request,
    Response
} from "express";
import {
    AuthResponse,
    UserService
} from "../../Services/UserService";
import {
    clearAuthCookies,
    readCookie,
    REFRESH_COOKIE_NAME,
    setAccessCookie,
    setRefreshCookie
} from "../../utils/cookies";
import { HttpError } from "../../Middleware/errorMiddleware";
import { SessionClientContext } from "../../Domain/repositories/IAuthSessionRepository";

import { WholesaleService } from "../../Services/WholesaleService";

export class AuthController {
    public constructor(
        private userService: UserService,
        private wholesale: WholesaleService
    ) {}

    public register = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const user = await this.userService.register(
                req.body
            );

            clearAuthCookies(res);

            res.status(201).json({
                user,
                verificationRequired: true
            });
        } catch (error) {
            next(error);
        }
    };

    public login = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const auth = await this.userService.login(
                req.body,
                this.clientContext(req)
            );

            this.writeAuthCookies(res, auth);

            res.status(200).json({
                user: await this.wholesale.publicUser(auth.user)
            });
        } catch (error) {
            next(error);
        }
    };

    public refresh = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const refreshToken = readCookie(
                req.headers.cookie,
                REFRESH_COOKIE_NAME
            );

            if (refreshToken.kind !== "value" || !refreshToken.value) {
                throw new HttpError(
                    401,
                    "Refresh session is required."
                );
            }

            const auth = await this.userService.refresh(
                refreshToken.value,
                this.clientContext(req)
            );

            this.writeAuthCookies(res, auth);

            res.status(200).json({
                user: await this.wholesale.publicUser(auth.user)
            });
        } catch (error) {
            clearAuthCookies(res);
            next(error);
        }
    };

    public logout = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const refreshToken = readCookie(
                req.headers.cookie,
                REFRESH_COOKIE_NAME
            );

            await this.userService.logout(
                refreshToken.kind === "value" ? refreshToken.value : null
            );

            clearAuthCookies(res);

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public me = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(
                    401,
                    "Authentication required."
                );
            }

            const user = await this.userService.getMe(
                req.user.id
            );

            res.status(200).json({
                user: await this.wholesale.publicUser(user)
            });
        } catch (error) {
            next(error);
        }
    };

    private writeAuthCookies(
        res: Response,
        auth: AuthResponse
    ): void {
        setAccessCookie(
            res,
            auth.accessToken
        );

        setRefreshCookie(
            res,
            auth.refreshToken,
            auth.refreshExpiresAt
        );
    }

    private clientContext(
        req: Request
    ): SessionClientContext {
        const rawUserAgent = req.headers["user-agent"];
        const userAgent = typeof rawUserAgent === "string"
            ? rawUserAgent.trim()
            : null;

        return {
            ipAddress: req.ip?.slice(0, 64) ?? null,
            userAgent: userAgent
                ? userAgent.slice(0, 500)
                : null
        };
    }
}

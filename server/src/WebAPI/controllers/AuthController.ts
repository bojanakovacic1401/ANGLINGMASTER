import { NextFunction, Request, Response } from "express";
import { AuthResponse, UserService } from "../../Services/UserService";
import {
    clearAuthCookies,
    readCookie,
    REFRESH_COOKIE_NAME,
    setAccessCookie,
    setRefreshCookie
} from "../../utils/cookies.ts";
import { HttpError } from "../../Middleware/errorMiddleware";

export class AuthController {
    public constructor(private userService: UserService) {}

    public register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const auth = await this.userService.register(req.body);
            this.writeAuthCookies(res, auth);
            res.status(201).json({ user: auth.user });
        } catch (error) {
            next(error);
        }
    };

    public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const auth = await this.userService.login(req.body);
            this.writeAuthCookies(res, auth);
            res.status(200).json({ user: auth.user });
        } catch (error) {
            next(error);
        }
    };

    public refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const refreshToken = readCookie(req.headers.cookie, REFRESH_COOKIE_NAME);
            if (!refreshToken) {
                throw new HttpError(401, "Refresh session is required.");
            }

            const auth = await this.userService.refresh(refreshToken);
            this.writeAuthCookies(res, auth);
            res.status(200).json({ user: auth.user });
        } catch (error) {
            clearAuthCookies(res);
            next(error);
        }
    };

    public logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const refreshToken = readCookie(req.headers.cookie, REFRESH_COOKIE_NAME);
            await this.userService.logout(refreshToken);
            clearAuthCookies(res);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.user) {
                throw new HttpError(401, "Authentication required.");
            }

            const user = await this.userService.getMe(req.user.id);
            res.status(200).json({ user });
        } catch (error) {
            next(error);
        }
    };

    private writeAuthCookies(
        res: Response,
        auth: AuthResponse
    ): void {
        setAccessCookie(res, auth.accessToken);
        setRefreshCookie(res, auth.refreshToken, auth.refreshExpiresAt);
    }
}

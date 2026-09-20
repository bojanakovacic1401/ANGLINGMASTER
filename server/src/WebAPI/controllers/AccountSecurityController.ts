import {
    NextFunction,
    Request,
    Response
} from "express";
import { AccountService } from "../../Services/AccountService";
import { HttpError } from "../../Middleware/errorMiddleware";
import { clearAuthCookies } from "../../utils/cookies";

export class AccountSecurityController {
    public constructor(
        private accountService: AccountService
    ) {}

    public verifyEmail = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.verifyEmail(
                req.body?.token
            );

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public resendVerification = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.requestVerification(
                req.body?.email
            );

            // Always 204 to avoid account enumeration.
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public forgotPassword = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.requestPasswordReset(
                req.body?.email
            );

            // Always 204 to avoid account enumeration.
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public resetPassword = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.resetPassword(
                req.body?.token,
                req.body?.password
            );

            clearAuthCookies(res);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public beginMfa = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = this.userId(req);

            const setup = await this.accountService.beginMfa(
                userId,
                req.body?.password
            );

            res.status(200).json(setup);
        } catch (error) {
            next(error);
        }
    };

    public confirmMfa = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = this.userId(req);

            const recoveryCodes =
                await this.accountService.confirmMfa(
                    userId,
                    req.body?.code
                );

            // Confirmation revokes refresh sessions. Force a fresh login that
            // actually proves the newly enabled second factor.
            clearAuthCookies(res);

            res.status(200).json({
                recoveryCodes,
                loginRequired: true
            });
        } catch (error) {
            next(error);
        }
    };

    public regenerateRecoveryCodes = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = this.userId(req);

            const recoveryCodes =
                await this.accountService.regenerateMfaRecoveryCodes(
                    userId,
                    req.body?.password,
                    req.body?.code,
                    req.body?.recoveryCode
                );

            res.status(200).json({
                recoveryCodes
            });
        } catch (error) {
            next(error);
        }
    };

    public disableMfa = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = this.userId(req);

            await this.accountService.disableMfa(
                userId,
                req.body?.password,
                req.body?.code,
                req.body?.recoveryCode
            );

            clearAuthCookies(res);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    private userId(req: Request): number {
        if (!req.user) {
            throw new HttpError(
                401,
                "Authentication required."
            );
        }

        return req.user.id;
    }
}

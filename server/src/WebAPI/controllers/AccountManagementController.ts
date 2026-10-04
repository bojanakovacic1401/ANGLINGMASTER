import {
    NextFunction,
    Request,
    Response
} from "express";
import { AccountService } from "../../Services/AccountService";
import { HttpError } from "../../Middleware/errorMiddleware";
import { clearAuthCookies } from "../../utils/cookies";

import { WholesaleService } from "../../Services/WholesaleService";

export class AccountManagementController {
    public constructor(
        private accountService: AccountService,
        private wholesale: WholesaleService
    ) {}

    public profile = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const user = await this.accountService.getProfile(
                this.userId(req)
            );

            res.status(200).json({ user: await this.wholesale.publicUser(user) });
        } catch (error) {
            next(error);
        }
    };

    public updateProfile = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const user = await this.accountService.updateProfile(
                this.userId(req),
                req.body,
                this.auditContext(req)
            );

            res.status(200).json({ user: await this.wholesale.publicUser(user) });
        } catch (error) {
            next(error);
        }
    };

    public requestEmailChange = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.requestEmailChange(
                this.userId(req),
                req.body,
                this.auditContext(req)
            );

            res.status(202).json({
                confirmationRequired: true
            });
        } catch (error) {
            next(error);
        }
    };

    public confirmEmailChange = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.confirmEmailChange(
                req.body?.token,
                this.auditContext(req)
            );

            clearAuthCookies(res);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public changePassword = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.changePassword(
                this.userId(req),
                req.body?.currentPassword,
                req.body?.newPassword,
                req.body?.code,
                req.body?.recoveryCode,
                this.auditContext(req)
            );

            clearAuthCookies(res);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public sessions = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const user = this.requireUser(req);

            const sessions = await this.accountService.listSessions(
                user.id,
                user.sessionId
            );

            res.status(200).json({ sessions });
        } catch (error) {
            next(error);
        }
    };

    public revokeSession = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const user = this.requireUser(req);
            const sessionId = req.params.sessionId as string;

            await this.accountService.revokeSession(
                user.id,
                sessionId,
                this.auditContext(req)
            );

            if (sessionId === user.sessionId) {
                clearAuthCookies(res);
            }

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public logoutAll = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.logoutAll(
                this.userId(req),
                this.auditContext(req)
            );

            clearAuthCookies(res);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    public deactivate = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            await this.accountService.deactivate(
                this.userId(req),
                req.body?.password,
                req.body?.code,
                req.body?.recoveryCode,
                this.auditContext(req)
            );

            clearAuthCookies(res);
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    };

    private userId(req: Request): number {
        return this.requireUser(req).id;
    }

    private requireUser(req: Request): NonNullable<Request["user"]> {
        if (!req.user) {
            throw new HttpError(
                401,
                "Authentication required."
            );
        }

        return req.user;
    }

    private auditContext(
        req: Request
    ): {
        requestId: string | null;
        ipAddress: string | null;
    } {
        return {
            requestId: req.requestId ?? null,
            ipAddress: req.ip?.slice(0, 64) ?? null
        };
    }
}

import { UserRole } from "../Domain/enums/UserRole";

declare global {
    namespace Express {
        interface Request {
            requestId?: string;
            user?: {
                id: number;
                role: UserRole;
                mfaEnabled: boolean;
                sessionId: string;
            };
        }
    }
}

export {};

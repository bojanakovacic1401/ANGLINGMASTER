import { UserRole } from "../Domain/enums/UserRole";

declare global {
    namespace Express {
        interface Request {
            user?: {
                id: number;
                role: UserRole;
                mfaEnabled: boolean;
            };
        }
    }
}

export {};

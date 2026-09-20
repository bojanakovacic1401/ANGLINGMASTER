import { User } from "../models/User";
import { UserRole } from "../enums/UserRole";

export type CreateUserInput = {
    name: string;
    lastname: string;
    username: string;
    email: string;
    avatarUrl?: string | null;
    passwordHash: string;
    role?: UserRole;
};

export interface IUserRepository {
    create(user: CreateUserInput): Promise<User>;
    findById(id: number): Promise<User | null>;
    findByEmail(email: string): Promise<User | null>;
    existsByEmailOrUsername(email: string, username: string): Promise<boolean>;
}

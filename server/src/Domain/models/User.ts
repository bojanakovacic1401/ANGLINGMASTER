import {UserRole} from "../enums/UserRole";

export class User {
    public constructor(
        public id: number = 0,
        public name: string = "",
        public lastname: string = "",
        public username: string = "",
        public email: string = "",
        public avatar_url: string | null =null,
        public password_hash : string = "",
        public role: string = "user"
    ) {}
}

export type PublicUser={
    id: number,
    name: string,
    lastname: string,
    username: string,
    email: string,
    avatar_url: string | null,
    role: string
}

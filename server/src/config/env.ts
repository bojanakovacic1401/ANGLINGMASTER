import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

const portRaw = process.env.PORT ?? "5000";
const port = Number(portRaw);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port.");
}

const jwtSecret = required("JWT_SECRET");
if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long.");
}

export const env = {
    NODE_ENV: process.env.NODE_ENV ?? "development",
    PORT: port,
    CLIENT_ORIGIN: required("CLIENT_ORIGIN"),
    DB_HOST: required("DB_HOST"),
    DB_PORT: Number(process.env.DB_PORT ?? "3306"),
    DB_USER: required("DB_USER"),
    DB_PASSWORD: process.env.DB_PASSWORD ?? "",
    DB_NAME: required("DB_NAME"),
    JWT_SECRET: jwtSecret,
    TERMS_VERSION: required("TERMS_VERSION")
} as const;

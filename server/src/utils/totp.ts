import { createHmac, randomBytes } from "crypto";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buffer: Buffer): string {
    let bits = "";
    for (const byte of buffer) bits += byte.toString(2).padStart(8, "0");
    let output = "";
    for (let i = 0; i < bits.length; i += 5) {
        output += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
    }
    return output;
}

function base32Decode(value: string): Buffer {
    let bits = "";
    for (const char of value.toUpperCase().replace(/\s+/g, "")) {
        const index = ALPHABET.indexOf(char);
        if (index < 0) throw new Error("Invalid base32 secret.");
        bits += index.toString(2).padStart(5, "0");
    }
    const bytes: number[] = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
    return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
    return base32Encode(randomBytes(20));
}

export function verifyTotp(secret: string, code: string, now = Date.now()): boolean {
    if (!/^\d{6}$/.test(code)) return false;
    for (let window = -1; window <= 1; window += 1) {
        const counter = Math.floor((now + window * 30000) / 1000 / 30);
        const buffer = Buffer.alloc(8);
        buffer.writeBigUInt64BE(BigInt(counter));
        const digest = createHmac("sha1", base32Decode(secret)).update(buffer).digest();
        const offset = digest[digest.length - 1] & 0x0f;
        const value = (((digest[offset] & 0x7f) << 24) | ((digest[offset + 1] & 0xff) << 16) | ((digest[offset + 2] & 0xff) << 8) | (digest[offset + 3] & 0xff)) % 1_000_000;
        if (value.toString().padStart(6, "0") === code) return true;
    }
    return false;
}

export function createOtpAuthUrl(issuer: string, account: string, secret: string): string {
    const label = encodeURIComponent(`${issuer}:${account}`);
    const params = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: "6", period: "30" });
    return `otpauth://totp/${label}?${params.toString()}`;
}

import axios from "axios";
import { api } from "@/services/api";
import type { AuthUser } from "./auth.service";

export async function getProfile(signal?: AbortSignal) {
  const { data } = await api.get<{ user: AuthUser }>("/account/profile", { signal });
  return data.user;
}

export async function updateProfile(payload: { name?: string; lastname?: string; username?: string; avatarUrl?: string | null }) {
  const { data } = await api.patch<{ user: AuthUser }>("/account/profile", payload);
  return data.user;
}

export function accountErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) {
      const translated: Record<string, string> = {
        "Password is incorrect.": "Lozinka nije ispravna.",
        "Invalid MFA code.": "MFA kod nije ispravan ili je istekao. Sačekaj novi kod i pokušaj ponovo.",
        "MFA is not enabled.": "MFA nije uključen na ovom nalogu.",
        "MFA code or recovery code is required.": "Potreban je MFA kod iz authenticator aplikacije.",
      };
      return translated[message] ?? message;
    }
    if (error.response?.status === 401) return "Potrebna je prijava.";
    if (!error.response) return "Nije moguće povezati se sa serverom.";
  }
  return "Došlo je do greške. Pokušaj ponovo.";
}

export type MfaSetupResponse = {
  secret: string;
  otpauthUrl: string;
};

export async function beginMfa(password: string) {
  const { data } = await api.post<MfaSetupResponse>("/account/mfa/setup", { password });
  return data;
}

export async function confirmMfa(code: string) {
  const { data } = await api.post<{ recoveryCodes: string[]; loginRequired: boolean }>("/account/mfa/confirm", { code });
  return data;
}

export async function regenerateMfaRecoveryCodes(payload: { password: string; code: string }) {
  const { data } = await api.post<{ recoveryCodes: string[] }>("/account/mfa/recovery-codes", payload);
  return data.recoveryCodes;
}

export async function resendVerification(email: string) {
  await api.post("/account/email/resend", { email });
}

export async function verifyEmail(token: string) {
  await api.post("/account/email/verify", { token });
}

export async function confirmEmailChange(token: string) {
  await api.post("/account/email/change/confirm", { token });
}

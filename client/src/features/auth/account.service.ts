import axios from "axios";
import { api, withSessionScope } from "@/services/api";
import type { AuthUser } from "./auth.service";

export async function getProfile(signal?: AbortSignal) {
  const { data } = await api.get<{ user: AuthUser }>("/account/profile", { signal });
  return data.user;
}

/**
 * Reads a profile only while the browser is still authenticated as the account
 * that opened the screen. Login/logout in another tab waits for this request,
 * and a changed account is rejected before any response is consumed.
 */
export async function getProfileForAccount(expectedAccountId: number, signal?: AbortSignal) {
  return withSessionScope(expectedAccountId, async (client) => {
    const { data } = await client.get<{ user: AuthUser }>("/account/profile", { signal });
    if (data.user.id !== expectedAccountId) {
      throw new Error("Nalog je promenjen u drugom tabu. Osveži stranicu i pokušaj ponovo.");
    }
    return data.user;
  });
}

export async function updateProfile(
  expectedAccountId: number,
  payload: { name?: string; lastname?: string; username?: string; avatarUrl?: string | null },
) {
  return withSessionScope(expectedAccountId, async (client) => {
    const { data } = await client.patch<{ user: AuthUser }>("/account/profile", payload);
    if (data.user.id !== expectedAccountId) {
      throw new Error("Nalog je promenjen u drugom tabu. Osveži stranicu i pokušaj ponovo.");
    }
    return data.user;
  });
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
  if (error instanceof Error && error.message.includes("Nalog je promenjen")) return error.message;
  return "Došlo je do greške. Pokušaj ponovo.";
}

export type MfaSetupResponse = {
  secret: string;
  otpauthUrl: string;
};

export async function beginMfa(expectedAccountId: number, password: string) {
  return withSessionScope(expectedAccountId, async (client) => {
    const { data } = await client.post<MfaSetupResponse>("/account/mfa/setup", { password });
    return data;
  });
}

export async function confirmMfa(expectedAccountId: number, code: string) {
  return withSessionScope(expectedAccountId, async (client) => {
    const { data } = await client.post<{ recoveryCodes: string[]; loginRequired: boolean }>("/account/mfa/confirm", { code });
    return data;
  });
}

export async function regenerateMfaRecoveryCodes(expectedAccountId: number, payload: { password: string; code: string }) {
  return withSessionScope(expectedAccountId, async (client) => {
    const { data } = await client.post<{ recoveryCodes: string[] }>("/account/mfa/recovery-codes", payload);
    return data.recoveryCodes;
  });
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

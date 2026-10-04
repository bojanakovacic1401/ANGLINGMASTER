import axios from "axios";
import { api, changeSession } from "@/services/api";

import type { WholesaleAccount } from "@/features/wholesale/wholesale.types";

export type AuthUser = {
  customerType?: "retail" | "wholesale";
  wholesale?: WholesaleAccount | null;
  createdAt?: string | null;
  id: number;
  name: string;
  lastname: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  role: "user" | "admin";
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
};

export type LoginPayload = {
  email: string;
  password: string;
  mfaCode?: string;
  recoveryCode?: string;
  emailCode?: string;
};

export type RegisterPayload = {
  name: string;
  lastname: string;
  username: string;
  email: string;
  password: string;
};

export async function login(payload: LoginPayload) {
  const { data } = await changeSession(client => client.post<{ user: AuthUser }>("/auth/login", payload));
  return data.user;
}


export async function getCurrentUser() {
  const { data } = await api.get<{ user: AuthUser }>("/auth/me");
  return data.user;
}

export async function logout() {
  await changeSession(client => client.post("/auth/logout"));
}

export async function register(payload: RegisterPayload) {
  const { data } = await api.post<{ user: AuthUser; verificationRequired: boolean }>("/auth/register", payload);
  return data;
}

export async function requestPasswordReset(email: string) {
  await api.post("/account/password/forgot", { email });
}

export async function resetPassword(token: string, password: string) {
  await api.post("/account/password/reset", { token, password });
}

export function authErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const responseMessage = error.response?.data?.message;
    if (typeof responseMessage === "string" && responseMessage.trim()) {
      return responseMessage;
    }

    if (!error.response) {
      return "Nije moguće povezati se sa serverom. Proveri da li je backend pokrenut.";
    }
  }

  return "Došlo je do greške. Pokušaj ponovo.";
}

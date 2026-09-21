import axios from "axios";
import { api } from "@/services/api";
import type { AuthUser } from "./auth.service";

export async function getProfile() {
  const { data } = await api.get<{ user: AuthUser }>("/account/profile");
  return data.user;
}

export async function updateProfile(payload: { name?: string; lastname?: string; username?: string; avatarUrl?: string | null }) {
  const { data } = await api.patch<{ user: AuthUser }>("/account/profile", payload);
  return data.user;
}

export function accountErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;
    if (error.response?.status === 401) return "Potrebna je prijava.";
    if (!error.response) return "Nije moguće povezati se sa serverom.";
  }
  return "Došlo je do greške. Pokušaj ponovo.";
}

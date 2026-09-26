import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { withBrowserLock } from "@/utils/browserLock";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.PROD ? "/api" : "http://localhost:5000/api");
const options = { baseURL: API_BASE_URL, withCredentials: true, timeout: 15_000, headers: { "Content-Type": "application/json" } };
export const api = axios.create(options);
const sessionApi = axios.create(options);
export const AUTH_CHANGED_KEY = "angling-master-auth-generation";
type SessionUser = { id: number };
type RetryConfig = InternalAxiosRequestConfig & { _authRetry?: boolean };
let refreshPromise: Promise<void> | null = null;

// Called only with the cross-tab auth lock held. Probe cookies AFTER waiting:
// another tab may already have rotated them. Never refresh blindly in each tab.
async function currentSession(): Promise<SessionUser | null> {
  try { return (await sessionApi.get<{ user: SessionUser }>("/auth/me")).data.user; }
  catch (error) { if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error; }
  try { return (await sessionApi.post<{ user: SessionUser }>("/auth/refresh", {})).data.user; }
  catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    throw error;
  }
}

function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = withBrowserLock("auth", async () => {
      if (!await currentSession()) throw new Error("Sesija je istekla. Prijavi se ponovo.");
    }).finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

/** Serializes login/logout with checkout so a different account cannot take its place. */
export async function changeSession<T>(work: (client: AxiosInstance) => Promise<T>): Promise<T> {
  return withBrowserLock("auth", async () => {
    const result = await work(sessionApi);
    try { localStorage.setItem(AUTH_CHANGED_KEY, crypto.randomUUID()); } catch { /* Cookies still remain authoritative. */ }
    return result;
  });
}

export async function withSessionScope<T>(expectedAccountId: number | null, work: (client: AxiosInstance) => Promise<T>): Promise<T> {
  return withBrowserLock("auth", async () => {
    const user = await currentSession();
    if ((user?.id ?? null) !== expectedAccountId) throw new Error("Nalog je promenjen u drugom tabu. Osveži stranicu i pokušaj ponovo.");
    return work(sessionApi);
  });
}

api.interceptors.response.use(response => response, async (error: AxiosError) => {
  const config = error.config as RetryConfig | undefined;
  const url = config?.url ?? "";
  if (error.response?.status === 401 && config && !config._authRetry &&
      !["/auth/login", "/auth/register", "/auth/refresh"].some(path => url.includes(path))) {
    config._authRetry = true;
    try { await refreshSession(); return api.request(config); }
    catch { /* Preserve original authorization failure; never replay more than once. */ }
  }
  return Promise.reject(error);
});

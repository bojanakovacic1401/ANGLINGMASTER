import axios from "axios";
import { useEffect, useState, type ReactNode } from "react";
import { AUTH_CHANGED_KEY } from "@/services/api";
import { getCurrentUser } from "./auth.service";
import { useAuthStore } from "./auth.store";

export function AuthBootstrap({ children }: { children: ReactNode }) {
  const setUser = useAuthStore((state) => state.setUser);
  const setHydrated = useAuthStore((state) => state.setHydrated);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let generation = 0;
    let lastFocusCheckAt = 0;

    const check = () => {
      const current = ++generation;
      void getCurrentUser()
        .then((user) => {
          if (active && current === generation) setUser(user);
        })
        .catch((error: unknown) => {
          if (!active || current !== generation) return;

          // Only an authoritative 401 means the cookie/session is no longer
          // valid. A transient 429, network interruption or server error must
          // never erase the persisted user and eject an admin to /prijava.
          if (axios.isAxiosError(error) && error.response?.status === 401) {
            setUser(null);
          }
        })
        .finally(() => {
          if (active && current === generation) {
            setHydrated(true);
            setReady(true);
          }
        });
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === AUTH_CHANGED_KEY) check();
    };

    const onFocus = () => {
      // File pickers and OS focus changes can emit focus repeatedly in a short
      // burst. One fresh session probe is enough.
      const now = Date.now();
      if (now - lastFocusCheckAt < 2_000) return;
      lastFocusCheckAt = now;
      check();
    };

    check();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
    };
  }, [setHydrated, setUser]);

  if (!ready) {
    return <div className="grid min-h-screen place-items-center bg-[var(--bg)]"><div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div>;
  }

  return children;
}

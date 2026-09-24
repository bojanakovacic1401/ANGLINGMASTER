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
    const check = () => {
      const current = ++generation;
      void getCurrentUser()
        .then(user => { if (active && current === generation) setUser(user); })
        .catch(() => { if (active && current === generation) setUser(null); })
        .finally(() => { if (active && current === generation) { setHydrated(true); setReady(true); } });
    };
    const onStorage = (event: StorageEvent) => { if (event.key === AUTH_CHANGED_KEY) check(); };
    check();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", check);
    return () => { active = false; window.removeEventListener("storage", onStorage); window.removeEventListener("focus", check); };
  }, [setHydrated, setUser]);

  if (!ready) {
    return <div className="grid min-h-screen place-items-center bg-[var(--bg)]"><div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div>;
  }

  return children;
}

import { useEffect, useState, type ReactNode } from "react";
import { getCurrentUser } from "./auth.service";
import { useAuthStore } from "./auth.store";

export function AuthBootstrap({ children }: { children: ReactNode }) {
  const setUser = useAuthStore((state) => state.setUser);
  const setHydrated = useAuthStore((state) => state.setHydrated);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => { if (active) setUser(user); })
      .catch(() => { if (active) setUser(null); })
      .finally(() => {
        if (active) {
          setHydrated(true);
          setReady(true);
        }
      });
    return () => { active = false; };
  }, [setHydrated, setUser]);

  if (!ready) {
    return <div className="grid min-h-screen place-items-center bg-[var(--bg)]"><div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div>;
  }

  return children;
}

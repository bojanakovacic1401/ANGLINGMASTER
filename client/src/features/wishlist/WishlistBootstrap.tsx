import { useEffect, type ReactNode } from "react";
import { useAuthStore } from "@/features/auth/auth.store";
import { useWishlistStore, WISHLIST_STORAGE_KEY } from "./wishlist.store";

export function WishlistBootstrap({ children }: { children: ReactNode }) {
  useEffect(() => {
    const syncAccount = () => { void useWishlistStore.getState().setAccount(useAuthStore.getState().user?.id ?? null); };
    syncAccount();
    const unsubscribe = useAuthStore.subscribe((state, previous) => {
      if (state.user?.id !== previous.user?.id) syncAccount();
    });
    const onFocus = () => {
      if (useWishlistStore.getState().accountId !== null) void useWishlistStore.getState().reload();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== WISHLIST_STORAGE_KEY) return;
      try {
        const stored = event.newValue ? JSON.parse(event.newValue) : null;
        useWishlistStore.getState().receiveGuestIds(stored?.state?.guestProductIds ?? stored?.state?.productIds ?? []);
      } catch { /* Ignore invalid browser storage from another tab. */ }
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    return () => { unsubscribe(); window.removeEventListener("focus", onFocus); window.removeEventListener("storage", onStorage); };
  }, []);
  return children;
}

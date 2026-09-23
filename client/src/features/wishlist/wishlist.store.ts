import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { editWishlist, fetchWishlist, mergeWishlist, wishlistError } from "./wishlist.service";

export const WISHLIST_STORAGE_KEY = "angling-master-wishlist";
export const WISHLIST_LIMIT = 200;
export function normalizeWishlistIds(value: unknown): number[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0 && id <= 4294967295))].slice(0, WISHLIST_LIMIT) : [];
}
type Notice = { id: number; message: string; error: boolean };
type WishlistState = {
  productIds: number[];
  guestProductIds: number[];
  accountId: number | null;
  status: "idle" | "loading" | "ready" | "error";
  busy: boolean;
  error: string | null;
  notice: Notice | null;
  setAccount: (accountId: number | null, force?: boolean) => Promise<void>;
  reload: () => Promise<void>;
  toggle: (productId: number) => Promise<void>;
  remove: (productId: number) => Promise<void>;
  clear: () => Promise<void>;
  receiveGuestIds: (ids: unknown) => void;
  dismissNotice: () => void;
};
let epoch = 0;
let noticeId = 0;
let started = false;
let guestStorageAvailable = true;
const guestStorage = createJSONStorage<{ guestProductIds: number[] }>(() => ({
  getItem: name => { try { return localStorage.getItem(name); } catch { return null; } },
  setItem: (name, value) => {
    try { localStorage.setItem(name, value); guestStorageAvailable = true; }
    catch { guestStorageAvailable = false; }
  },
  removeItem: name => { try { localStorage.removeItem(name); } catch { guestStorageAvailable = false; } }
}));

export const useWishlistStore = create<WishlistState>()(persist((set, get) => {
  const notify = (message: string, error = false) => set({ notice: { id: ++noticeId, message, error } });
  const edit = async (operation: "add" | "remove" | "clear", productId?: number) => {
    const state = get();
    if (state.busy || state.status !== "ready") return;
    if (operation !== "clear" && !normalizeWishlistIds([productId]).length) return;
    if (operation === "add" && state.productIds.length >= WISHLIST_LIMIT && !state.productIds.includes(productId!)) {
      notify(`Možeš sačuvati najviše ${WISHLIST_LIMIT} favorita.`, true); return;
    }
    const message = operation === "add" ? "Proizvod je dodat u favorite." : operation === "clear" ? "Lista favorita je obrisana." : "Proizvod je uklonjen iz favorita.";
    if (state.accountId === null) {
      const productIds = operation === "clear" ? [] : operation === "add" ? [...new Set([productId!, ...state.productIds])] : state.productIds.filter(id => id !== productId);
      set({ productIds, guestProductIds: productIds });
      notify(guestStorageAvailable ? message : "Pregledač ne dozvoljava čuvanje favorita. Izbor važi samo dok je ova stranica otvorena.", !guestStorageAvailable); return;
    }
    const requestEpoch = epoch;
    set({ busy: true });
    try {
      const data = await editWishlist(state.accountId, operation, productId);
      if (epoch !== requestEpoch) return;
      if (data.accountId !== state.accountId) throw new Error("Account changed");
      set({ productIds: normalizeWishlistIds(data.productIds) });
      notify(message);
    } catch (error) {
      if (epoch === requestEpoch) notify(wishlistError(error), true);
    } finally { if (epoch === requestEpoch) set({ busy: false }); }
  };
  return {
    productIds: [], guestProductIds: [], accountId: null, status: "idle", busy: false, error: null, notice: null,
    setAccount: async (accountId, force = false) => {
      if (started && get().accountId === accountId && !force) return;
      started = true;
      const requestEpoch = ++epoch;
      const guestIds = get().guestProductIds;
      set({ accountId, productIds: accountId === null ? guestIds : [], status: accountId === null ? "ready" : "loading", busy: false, error: null, notice: null });
      if (accountId === null) return;
      try {
        const data = guestIds.length ? await mergeWishlist(accountId, guestIds) : await fetchWishlist();
        if (epoch !== requestEpoch) return;
        if (data.accountId !== accountId) throw new Error("Account changed");
        const remaining = normalizeWishlistIds(data.unmergedProductIds);
        set({ productIds: normalizeWishlistIds(data.productIds), guestProductIds: normalizeWishlistIds([...get().guestProductIds.filter(id => !guestIds.includes(id)), ...remaining]), status: "ready" });
        if (remaining.length) notify("Nalog ima 200 favorita. Preostali izbor je sačuvan na ovom uređaju.", true);
      } catch (error) {
        if (epoch !== requestEpoch) return;
        const message = wishlistError(error);
        set({ status: "error", error: message }); notify(message, true);
      }
    },
    reload: async () => { if (!get().busy && get().status !== "loading") await get().setAccount(get().accountId, true); },
    toggle: async id => edit(get().productIds.includes(id) ? "remove" : "add", id),
    remove: async id => edit("remove", id),
    clear: async () => edit("clear"),
    receiveGuestIds: ids => {
      const guestProductIds = normalizeWishlistIds(ids);
      set({ guestProductIds, ...(get().accountId === null ? { productIds: guestProductIds } : {}) });
    },
    dismissNotice: () => set({ notice: null })
  };
}, {
  name: WISHLIST_STORAGE_KEY,
  version: 3,
  storage: guestStorage,
  // Account data is stored in MySQL, never in the browser's persisted guest list.
  partialize: state => ({ guestProductIds: state.guestProductIds }),
  migrate: value => {
    const old = value as { productIds?: unknown; guestProductIds?: unknown } | null;
    return { guestProductIds: normalizeWishlistIds(old?.guestProductIds ?? old?.productIds) };
  },
  merge: (persisted, current) => ({ ...current, guestProductIds: normalizeWishlistIds((persisted as { guestProductIds?: unknown } | null)?.guestProductIds) })
}));

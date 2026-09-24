import { create } from "zustand";
import { withBrowserLock } from "@/utils/browserLock";

export type CartLine = { productId: number; variantId: number | null; quantity: number };
export type CartSnapshot = { items: CartLine[]; cartId: string; revision: number };
export type CartAddedNotification = { id: number; quantity: number; error?: string };
type CartState = CartSnapshot & {
  addedNotification: CartAddedNotification | null;
  adjustQuantity: (productId: number, variantId: number | null, delta: number, max?: number) => Promise<void>;
  setQuantity: (productId: number, variantId: number | null, quantity: number) => Promise<void>;
  addItem: (productId: number, variantId?: number | null, quantity?: number) => Promise<void>;
  removeItem: (productId: number, variantId?: number | null) => Promise<void>;
  clearCart: () => Promise<void>;
  dismissAddedNotification: () => void;
};
export const CART_STORAGE_KEY = "angling-master-cart";
export const CART_LOCK = "cart-and-checkout";
let sequence = 0;
const sameLine = (item: CartLine, id: number, variantId: number | null) => item.productId === id && item.variantId === variantId;
function normalize(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const result: CartLine[] = [];
  for (const item of value) {
    if (!item || !Number.isSafeInteger(item.productId) || item.productId <= 0 ||
        (item.variantId != null && (!Number.isSafeInteger(item.variantId) || item.variantId <= 0)) ||
        !Number.isFinite(item.quantity) || item.quantity < 1) continue;
    const variantId = item.variantId ?? null;
    const existing = result.find(x => sameLine(x, item.productId, variantId));
    if (existing) existing.quantity = Math.min(1000, existing.quantity + Math.floor(item.quantity));
    else result.push({ productId: item.productId, variantId, quantity: Math.min(1000, Math.floor(item.quantity)) });
  }
  return result;
}
export function readCartSnapshot(): CartSnapshot {
  const raw = localStorage.getItem(CART_STORAGE_KEY);
  if (!raw) return { items: [], cartId: "empty", revision: 0 };
  // Do not overwrite unreadable storage with an empty cart.
  const saved = JSON.parse(raw)?.state;
  if (!saved || !Array.isArray(saved.items)) throw new Error("Sačuvana korpa nije čitljiva. Obrati se podršci pre brisanja podataka pregledača.");
  return { items: normalize(saved.items), cartId: typeof saved.cartId === "string" ? saved.cartId : "legacy",
    revision: Number.isSafeInteger(saved.revision) && saved.revision >= 0 ? saved.revision : 0 };
}
function initialCart(): CartSnapshot {
  try { return readCartSnapshot(); } catch { return { items: [], cartId: "unavailable", revision: 0 }; }
}
/** Caller must hold CART_LOCK. Notifications must never rewrite persisted cart data. */
export function writeCartSnapshot(snapshot: CartSnapshot) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ state: snapshot, version: 5 }));
  useCartStore.setState(snapshot);
}
function syncCart() {
  try { useCartStore.setState(readCartSnapshot()); } catch { /* Retain the last readable cart. */ }
}
async function mutate(change: (items: CartLine[]) => CartLine[], quantity?: number) {
  try {
    await withBrowserLock(CART_LOCK, () => {
      const current = readCartSnapshot();
      const items = change(current.items);
      if (items.length > 100 && items.length > current.items.length) throw new Error("Korpa može imati najviše 100 različitih stavki.");
      writeCartSnapshot({ items, cartId: current.cartId === "empty" || current.cartId === "legacy" ? crypto.randomUUID() : current.cartId, revision: current.revision + 1 });
      if (quantity) useCartStore.setState({ addedNotification: { id: ++sequence, quantity } });
    });
  } catch (error) {
    useCartStore.setState({ addedNotification: { id: ++sequence, quantity: 0,
      error: error instanceof Error ? error.message : "Korpa nije sačuvana. Omogući čuvanje podataka u pregledaču i pokušaj ponovo." } });
  }
}
export const useCartStore = create<CartState>()(() => ({
  ...initialCart(), addedNotification: null,
  addItem: async (id, variantId = null, quantity = 1) => {
    if (!Number.isSafeInteger(id) || id <= 0 || (variantId !== null && (!Number.isSafeInteger(variantId) || variantId <= 0)) || !Number.isFinite(quantity) || quantity < 1) return;
    const amount = Math.min(1000, Math.floor(quantity));
    await mutate(items => {
      const existing = items.find(x => sameLine(x, id, variantId));
      if (existing && existing.quantity + amount > 1000) throw new Error("Najviše 1000 komada jedne varijante može biti u korpi.");
      return existing ? items.map(x => sameLine(x, id, variantId) ? { ...x, quantity: x.quantity + amount } : x) : [...items, { productId: id, variantId, quantity: amount }];
    }, amount);
  },
  adjustQuantity: async (id, variantId, delta, max = 1000) => {
    if (!Number.isFinite(delta) || !Number.isFinite(max)) return;
    await mutate(items => items.map(x => sameLine(x, id, variantId) ? { ...x, quantity: Math.max(1, Math.min(1000, Math.max(1, max), x.quantity + Math.trunc(delta))) } : x));
  },
  setQuantity: async (id, variantId, quantity) => {
    if (!Number.isFinite(quantity) || quantity < 1) return;
    await mutate(items => items.map(x => sameLine(x, id, variantId) ? { ...x, quantity: Math.min(1000, Math.floor(quantity)) } : x));
  },
  removeItem: (id, variantId = null) => mutate(items => items.filter(x => !sameLine(x, id, variantId))),
  clearCart: () => mutate(() => []),
  dismissAddedNotification: () => useCartStore.setState({ addedNotification: null }),
}));
if (typeof window !== "undefined") {
  window.addEventListener("storage", event => { if (event.key === CART_STORAGE_KEY || event.key === null) syncCart(); });
  window.addEventListener("focus", syncCart);
}

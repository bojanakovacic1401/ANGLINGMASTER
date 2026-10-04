import { create } from "zustand";
import { withBrowserLock } from "@/utils/browserLock";

import type { WholesalePack } from "@/features/wholesale/wholesale.types";
export type CartLine = { productId: number; variantId: number | null; quantity: number; pack?: WholesalePack };
export type CartSnapshot = { items: CartLine[]; cartId: string; revision: number };
export type CartAddedNotification = { id: number; quantity: number; error?: string };
type CartState = CartSnapshot & {
  addedNotification: CartAddedNotification | null;
  addPack: (productId: number, mode: "fixed" | "mixed", size: number, contents: Array<{ variantId: number | null; quantity: number }>, count: number) => Promise<void>;
  setPackCount: (packId: string, count: number) => Promise<void>;
  adjustPackCount: (packId: string, delta: number) => Promise<void>;
  removePack: (packId: string) => Promise<void>;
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
const sameLine = (item: CartLine, id: number, variantId: number | null) => item.productId === id && item.variantId === variantId && !item.pack;
function normalize(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const result: CartLine[] = [];
  for (const item of value) {
    if (!item || !Number.isSafeInteger(item.productId) || item.productId <= 0 ||
        (item.variantId != null && (!Number.isSafeInteger(item.variantId) || item.variantId <= 0)) ||
        !Number.isFinite(item.quantity) || item.quantity < 1) continue;
    const variantId = item.variantId ?? null;
    if (item.pack !== undefined) {
      const p = item.pack;
      if (!p || typeof p.id !== "string" || !/^[0-9a-f-]{36}$/i.test(p.id) || !["fixed", "mixed"].includes(p.mode) || !Number.isInteger(p.size) || p.size < 1 || p.size > 1000 || !Number.isInteger(p.count) || p.count < 1 || p.count > 1000 || !Number.isInteger(item.quantity) || item.quantity > 1000) throw new Error("Sačuvani B2B paket nije ispravan. Uklonite ga i ponovo sastavite.");
      result.push({ productId: item.productId, variantId, quantity: item.quantity, pack: { id: p.id, mode: p.mode, size: p.size, count: p.count } });
      continue;
    }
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
  addPack: async (productId, mode, size, contents, count) => {
    await mutate(items => {
      if (!Number.isSafeInteger(productId) || productId < 1 || !["fixed", "mixed"].includes(mode) || !Number.isInteger(size) || size < 1 || size > 1000 || !Number.isInteger(count) || count < 1 || count > 1000 || !contents.length || (mode === "fixed" && contents.length !== 1) || new Set(contents.map(c => c.variantId)).size !== contents.length || contents.some(c => !Number.isInteger(c.quantity) || c.quantity < 1 || (c.variantId !== null && (!Number.isSafeInteger(c.variantId) || c.variantId < 1))) || contents.reduce((sum, c) => sum + c.quantity, 0) !== size) throw new Error("Paket nije potpuno popunjen.");
      const pack = { id: crypto.randomUUID(), mode, size, count };
      const lines = contents.map(c => ({ productId, variantId: c.variantId, quantity: c.quantity * count, pack }));
      for (const line of lines) if (items.filter(x => x.productId === productId && x.variantId === line.variantId).reduce((sum, x) => sum + x.quantity, line.quantity) > 1000) throw new Error("Najviše 1000 komada jedne varijante može biti u korpi.");
      return [...items, ...lines];
    }, size * count);
  },
  setPackCount: (id, count) => mutate(items => {
    if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error("Neispravan broj paketa.");
    const next = items.map(line => line.pack?.id === id ? { ...line, quantity: line.quantity / line.pack.count * count, pack: { ...line.pack, count } } : line);
    for (const line of next) if (next.filter(x => x.productId === line.productId && x.variantId === line.variantId).reduce((sum, x) => sum + x.quantity, 0) > 1000) throw new Error("Najviše 1000 komada jedne varijante može biti u korpi.");
    return next;
  }),
  adjustPackCount: (id, delta) => mutate(items => {
    const group = items.filter(line => line.pack?.id === id);
    if (!group.length || !Number.isInteger(delta)) return items;
    const count = group[0].pack!.count + delta;
    if (count < 1 || count > 1000) return items;
    const next = items.map(line => line.pack?.id === id ? { ...line, quantity: line.quantity / line.pack.count * count, pack: { ...line.pack, count } } : line);
    for (const line of next) if (!Number.isInteger(line.quantity) || next.filter(x => x.productId === line.productId && x.variantId === line.variantId).reduce((sum, x) => sum + x.quantity, 0) > 1000) throw new Error("Najviše 1000 komada jedne varijante može biti u korpi.");
    return next;
  }),
  removePack: id => mutate(items => items.filter(line => line.pack?.id !== id)),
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

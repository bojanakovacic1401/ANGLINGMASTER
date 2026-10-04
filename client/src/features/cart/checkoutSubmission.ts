import { withBrowserLock } from "@/utils/browserLock";
import { withSessionScope } from "@/services/api";
import { CART_LOCK, readCartSnapshot, writeCartSnapshot, useCartStore, type CartSnapshot } from "./cart.store";
import { createOrder, type CheckoutPayload } from "./order.service";
const INTENT_KEY = "angling-master-checkout-intent-v2";

export async function submitCheckout(payload: CheckoutPayload, accountId: number | null, expected: CartSnapshot) {
  return withBrowserLock(CART_LOCK, async () => {
    const current = readCartSnapshot();
    useCartStore.setState(current);
    const submittedItems = payload.items.map(item => ({ productId: item.productId, variantId: item.variantId ?? null, quantity: item.quantity, ...(item.pack ? { pack: item.pack } : {}) }));
    if (JSON.stringify(submittedItems) !== JSON.stringify(current.items) || !current.items.length || current.cartId !== expected.cartId || current.revision !== expected.revision || JSON.stringify(current.items) !== JSON.stringify(expected.items)) {
      throw new Error("Korpa je promenjena ili poručena u drugom tabu. Proveri trenutno stanje pre poručivanja.");
    }
    const bytes = new TextEncoder().encode(JSON.stringify({ accountId, cartId: current.cartId, revision: current.revision, payload }));
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const signature = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
    let saved: { signature?: string; key?: string } | null = null;
    const raw = localStorage.getItem(INTENT_KEY);
    if (raw) saved = JSON.parse(raw);
    const key = saved?.signature === signature && typeof saved.key === "string" && /^checkout-[a-f0-9-]{36}$/.test(saved.key)
      ? saved.key : `checkout-${crypto.randomUUID()}`;
    // Persist BEFORE sending. Network uncertainty retains the same retry identity.
    localStorage.setItem(INTENT_KEY, JSON.stringify({ signature, key }));
    const created = await withSessionScope(accountId, client => createOrder(payload, key, client));
    // Cart mutations in every tab wait for this lock; newly added items cannot be lost.
    writeCartSnapshot({ items: [], cartId: crypto.randomUUID(), revision: current.revision + 1 });
    return created;
  });
}

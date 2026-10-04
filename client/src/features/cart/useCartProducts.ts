import { useEffect, useMemo, useState } from "react";
import { getProductsByIds, productErrorMessage } from "@/features/products/product.service";
import type { ShopProduct, ShopProductVariant } from "@/features/products/products.data";
import type { CartLine } from "./cart.store";
import { useAuthStore } from "@/features/auth/auth.store";
export type ResolvedCartLine = CartLine & { product: ShopProduct; variant: ShopProductVariant | null; unitPrice: number; availableStock: number; lineTotal: number };
export function useCartProducts(items: CartLine[]) {
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const idsKey = [...new Set(items.map(item => item.productId))].sort((a, b) => a - b).join(",");
  const user = useAuthStore(s => s.user);
  const requestKey = `${idsKey}:${attempt}:${user?.id ?? "guest"}:${user?.customerType ?? "retail"}`;
  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    if (!idsKey) { setProducts([]); setLoadedKey(requestKey); return; }
    void getProductsByIds(idsKey.split(",").map(Number), controller.signal)
      .then(result => { if (!controller.signal.aborted) setProducts(result); })
      .catch(reason => { if (!controller.signal.aborted) setError(productErrorMessage(reason)); })
      .finally(() => { if (!controller.signal.aborted) setLoadedKey(requestKey); });
    return () => controller.abort();
  }, [idsKey, requestKey]);
  const resolved = useMemo<ResolvedCartLine[]>(() => items.flatMap(item => {
    const product = products.find(p => p.id === item.productId); if (!product) return [];
    const variant = item.variantId === null ? null : product.variants.find(v => v.id === item.variantId) ?? null;
    if (item.variantId !== null && !variant) return [];
    const unitPrice = variant?.price ?? product.basePrice;
    return [{ ...item, product, variant, unitPrice, availableStock: variant?.stock ?? product.baseStock, lineTotal: unitPrice * item.quantity }];
  }), [items, products]);
  const loading = items.length > 0 && loadedKey !== requestKey;
  const missingItems = loading || error ? [] : items.filter(item => !resolved.some(p => p.productId === item.productId && p.variantId === item.variantId && p.pack?.id === item.pack?.id));
  return { products: resolved, loading, error, missingItems, retry: () => setAttempt(x => x + 1) };
}

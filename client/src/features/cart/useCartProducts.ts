import { useEffect, useMemo, useState } from "react";
import { getProductsByIds } from "@/features/products/product.service";
import type { ShopProduct, ShopProductVariant } from "@/features/products/products.data";
import type { CartLine } from "./cart.store";

export type ResolvedCartLine = CartLine & {
  product: ShopProduct;
  variant: ShopProductVariant | null;
  unitPrice: number;
  availableStock: number;
  lineTotal: number;
};

export function useCartProducts(items: CartLine[]) {
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(items.length > 0);
  const [error, setError] = useState<string | null>(null);
  const idsKey = items.map((item) => item.productId).sort((a, b) => a - b).join(",");

  useEffect(() => {
    let active = true;
    if (!items.length) {
      setProducts([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    getProductsByIds(items.map((item) => item.productId))
      .then((result) => { if (active) setProducts(result); })
      .catch(() => { if (active) setError("Nije moguće učitati proizvode iz korpe."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [idsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const resolved = useMemo<ResolvedCartLine[]>(() => {
    return items.flatMap((item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      if (!product) return [];
      const variant = item.variantId == null ? null : product.variants.find((candidate) => candidate.id === item.variantId) ?? null;
      if (item.variantId != null && !variant) return [];
      const unitPrice = variant?.price ?? product.price;
      const availableStock = variant?.stock ?? product.stock;
      return [{ ...item, product, variant, unitPrice, availableStock, lineTotal: unitPrice * item.quantity }];
    });
  }, [items, products]);

  return { products: resolved, loading, error };
}

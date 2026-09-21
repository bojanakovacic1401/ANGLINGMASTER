import { Heart, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ProductGrid } from "@/components/common/ProductGrid";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { getProductsByIds } from "@/features/products/product.service";
import type { ShopProduct } from "@/features/products/products.data";
import { useWishlistStore } from "@/features/wishlist/wishlist.store";

export function WishlistPage() {
  const productIds = useWishlistStore((state) => state.productIds);
  const clear = useWishlistStore((state) => state.clear);
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!productIds.length) {
      setProducts([]);
      return;
    }
    setLoading(true);
    getProductsByIds(productIds)
      .then((result) => active && setProducts(result))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [productIds]);

  return (
    <>
      <PageHero title="Lista želja" description="Sačuvani proizvodi kojima želiš da se vratiš kasnije." />
      <Container className="py-10 sm:py-12 lg:py-14">
        {loading ? (
          <div className="grid min-h-[260px] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div>
        ) : products.length ? (
          <>
            <div className="mb-6 flex items-center justify-between gap-4">
              <p className="text-sm text-[var(--text-muted)]">Sačuvano: <strong className="text-[var(--text)]">{products.length}</strong></p>
              <button type="button" onClick={clear} className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-muted)] transition hover:text-brand-500">
                <Trash2 size={16} /> Obriši listu
              </button>
            </div>
            <ProductGrid products={products} />
          </>
        ) : (
          <div className="brand-pattern grid min-h-[360px] place-items-center rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-soft dark:shadow-soft-dark">
            <div>
              <Heart size={40} className="mx-auto text-brand-500" />
              <h2 className="font-brand mt-4 text-3xl text-[var(--text)]">Lista želja je prazna</h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">Klikni na srce na stranici proizvoda da ga sačuvaš ovde.</p>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}

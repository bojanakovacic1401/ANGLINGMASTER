import { Heart, Maximize2, Minus, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { useCartStore } from "@/features/cart/cart.store";
import { getProduct, productErrorMessage } from "@/features/products/product.service";
import type { ShopProduct } from "@/features/products/products.data";
import { categoryHref } from "@/features/products/products.data";
import { useWishlistStore } from "@/features/wishlist/wishlist.store";
import { formatPrice } from "@/utils/formatPrice";

export function ProductDetailsPage() {
  const { slug = "" } = useParams();
  const productId = Number(slug);
  const [product, setProduct] = useState<ShopProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const addItem = useCartStore((state) => state.addItem);
  const wishlist = useWishlistStore((state) => state.productIds);
  const toggleWishlist = useWishlistStore((state) => state.toggle);

  useEffect(() => {
    let active = true;
    if (!Number.isInteger(productId) || productId <= 0) {
      setLoading(false);
      setProduct(null);
      setError("Proizvod nije pronađen.");
      return;
    }
    setLoading(true);
    setError(null);
    getProduct(productId)
      .then((result) => {
        if (!active) return;
        setProduct(result);
        setActiveImage(0);
        setQuantity(1);
      })
      .catch((reason) => active && setError(productErrorMessage(reason)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [productId]);

  const gallery = useMemo(() => product?.images ?? [], [product]);
  const activeSrc = gallery[activeImage] ?? product?.image ?? null;

  if (loading) {
    return <Container className="grid min-h-[540px] place-items-center"><div className="h-11 w-11 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></Container>;
  }

  if (!product || error) {
    return <ProductNotFound message={error ?? "Proizvod nije pronađen."} />;
  }

  const isFavorite = wishlist.includes(product.id);
  const isAvailable = product.available;

  return (
    <>
      <Container className="py-5 sm:py-6">
        <Breadcrumbs items={[
          { label: "Početna", href: "/" },
          { label: "Proizvodi", href: "/proizvodi" },
          { label: product.category, href: categoryHref(product.category) },
          { label: product.name },
        ]} />
      </Container>

      <Container className="pb-10 sm:pb-12 lg:pb-14">
        <section className="product-reference-shell brand-pattern overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark">
          <div className="grid lg:grid-cols-[minmax(0,1.06fr)_minmax(380px,0.94fr)]">
            <div className="border-b border-[var(--border)] p-4 sm:p-5 lg:border-b-0 lg:border-r lg:p-6">
              <div className="grid gap-3 sm:grid-cols-[76px_minmax(0,1fr)]">
                {gallery.length > 1 ? (
                  <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col sm:overflow-visible">
                    {gallery.map((src, index) => (
                      <button
                        key={`${src}-${index}`}
                        type="button"
                        onClick={() => setActiveImage(index)}
                        className={`relative h-[72px] w-[72px] flex-none overflow-hidden rounded-lg border bg-[var(--surface-2)] transition lg:h-[78px] lg:w-[78px] ${activeImage === index ? "border-brand-500 ring-1 ring-brand-500" : "border-[var(--border)] hover:border-brand-500/55"}`}
                        aria-label={`Fotografija ${index + 1}`}
                      >
                        <img src={src} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className={gallery.length > 1 ? "order-1 sm:order-2" : "sm:col-span-2"}>
                  <div className="relative aspect-square overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                    {activeSrc ? (
                      <img src={activeSrc} alt={product.name} className="h-full w-full object-contain p-3 sm:p-5" />
                    ) : (
                      <div className="product-image-placeholder absolute inset-0 grid place-items-center"><span className="font-brand text-7xl text-[var(--text)]/45">AM</span></div>
                    )}
                    {activeSrc ? (
                      <a href={activeSrc} target="_blank" rel="noreferrer" className="absolute bottom-3 right-3 z-20 grid h-9 w-9 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-alpha)] text-[var(--text)] backdrop-blur-sm transition hover:border-brand-500 hover:text-brand-500" aria-label="Otvori sliku u punoj veličini">
                        <Maximize2 size={16} />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7 lg:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex rounded border border-brand-500/45 bg-brand-500/8 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.22em] text-brand-500">{product.category}</span>
                  <h1 className="font-brand mt-3 text-3xl leading-[0.98] text-[var(--text)] sm:text-4xl lg:text-[2.65rem]">{product.name}</h1>
                </div>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`grid h-10 w-10 flex-none place-items-center rounded-lg border transition ${isFavorite ? "border-brand-500 bg-brand-500/10 text-brand-500" : "border-[var(--border)] text-[var(--text-muted)] hover:border-brand-500 hover:text-brand-500"}`}
                  aria-label={isFavorite ? "Ukloni iz liste želja" : "Dodaj u listu želja"}
                  aria-pressed={isFavorite}
                >
                  <Heart size={19} fill={isFavorite ? "currentColor" : "none"} />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <span className={isAvailable ? "font-bold text-emerald-500" : "font-bold text-rose-500"}>{isAvailable ? "● Na stanju" : "● Nije na stanju"}</span>
                <span className="text-[var(--text-muted)]">SKU: {product.sku}</span>
              </div>

              <p className="mt-5 text-3xl font-black leading-none text-[var(--text)] sm:text-4xl">{formatPrice(product.price)}</p>
              {product.description ? <p className="mt-4 text-sm leading-6 text-[var(--text-muted)] sm:text-[15px]">{product.description}</p> : null}

              <div className="mt-7 grid gap-2 sm:grid-cols-[96px_minmax(0,1fr)]">
                <div className="grid h-12 grid-cols-[32px_1fr_32px] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                  <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="grid place-items-center text-[var(--text)] hover:bg-[var(--surface)]" aria-label="Smanji količinu"><Minus size={14} /></button>
                  <span className="grid place-items-center border-x border-[var(--border)] text-sm font-black text-[var(--text)]">{quantity}</span>
                  <button type="button" onClick={() => setQuantity((value) => Math.min(product.stock, value + 1))} disabled={!isAvailable || quantity >= product.stock} className="grid place-items-center text-[var(--text)] hover:bg-[var(--surface)] disabled:opacity-35" aria-label="Povećaj količinu"><Plus size={14} /></button>
                </div>
                <button type="button" disabled={!isAvailable} onClick={() => addItem(product.id, quantity)} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-black text-white transition hover:bg-brand-600 disabled:opacity-45"><ShoppingCart size={18} /> Dodaj u korpu</button>
              </div>

              <p className="mt-4 text-xs leading-5 text-[var(--text-muted)]">Cena i raspoloživost dolaze direktno iz prodavnice. Stanje lagera se ponovo proverava prilikom poručivanja.</p>
            </div>
          </div>
        </section>
      </Container>

      <Container className="pb-14 sm:pb-16 lg:pb-20">
        <section className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] px-5 py-7 shadow-soft dark:shadow-soft-dark sm:px-7 lg:px-8">
          <div className="flex items-center gap-4"><div className="h-px flex-1 bg-[var(--border)]" /><p className="text-[11px] font-black uppercase tracking-[0.34em] text-[var(--text-muted)]">Karakteristike</p><div className="h-px flex-1 bg-[var(--border)]" /></div>
          <div className="mx-auto mt-6 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SpecCard label="Kategorija" value={product.category} />
            <SpecCard label="Šifra proizvoda" value={product.sku} />
            <SpecCard label="Dostupnost" value={isAvailable ? "Na stanju" : "Nije na stanju"} accent={isAvailable} />
            <SpecCard label="Stanje lagera" value={`${product.stock} kom`} />
            <SpecCard label="Cena" value={formatPrice(product.price)} />
            <SpecCard label="Poreska oznaka" value={product.fiscalTaxLabel || "—"} />
          </div>
        </section>
      </Container>
    </>
  );
}

function SpecCard({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface-2)] px-5 py-4"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--text-muted)]">{label}</p><p className={`mt-2 break-words text-sm font-black ${accent ? "text-emerald-500" : "text-[var(--text)]"}`}>{value}</p></div>;
}

function ProductNotFound({ message }: { message: string }) {
  return <Container className="py-14 sm:py-20"><div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center"><h1 className="font-brand text-4xl text-[var(--text)]">Proizvod nije pronađen</h1><p className="mx-auto mt-3 max-w-lg text-sm text-[var(--text-muted)]">{message}</p><Link to="/proizvodi" className="mt-7 inline-flex h-11 items-center rounded-lg bg-brand-500 px-5 text-sm font-bold text-white">Nazad na proizvode</Link></div></Container>;
}

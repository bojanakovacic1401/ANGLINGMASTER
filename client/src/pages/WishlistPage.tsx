import axios from "axios";
import { ArrowRight, Heart, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ProductGrid } from "@/components/common/ProductGrid";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { getProduct } from "@/features/products/product.service";
import type { ShopProduct } from "@/features/products/products.data";
import { useWishlistStore } from "@/features/wishlist/wishlist.store";

const PAGE_SIZE = 12;
export function WishlistPage() {
  const { productIds, accountId, status, busy, error, reload, clear, remove } = useWishlistStore();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [missing, setMissing] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(productIds.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageIds = productIds.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const idsKey = pageIds.join(",");

  useEffect(() => { setPage(1); }, [accountId]);
  useEffect(() => {
    let active = true;
    setProducts([]); setMissing([]); setLoadError(null);
    const ids = idsKey ? idsKey.split(",").map(Number) : [];
    if (!ids.length || status !== "ready") { setLoading(false); return; }
    setLoading(true);
    // Bounded page avoids hundreds of requests for large saved lists.
    Promise.all(ids.map(async id => {
      try { return { id, product: await getProduct(id) }; }
      catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return { id, product: null };
        throw error;
      }
    })).then(result => {
      if (!active) return;
      setProducts(result.flatMap(item => item.product ? [item.product] : []));
      setMissing(result.filter(item => !item.product).map(item => item.id));
    }).catch(() => {
      if (active) setLoadError("Proizvodi trenutno ne mogu da se učitaju. Tvoji favoriti su sačuvani — pokušaj ponovo.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [idsKey, status, accountId, attempt]);

  const retry = () => { if (status === "error") void reload(); else setAttempt(value => value + 1); };
  return <>
    <PageHero title="Favoriti" description="Tvoji omiljeni proizvodi, sačuvani na jednom mestu." compact />
    <Container className="py-10 sm:py-12 lg:py-14">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm font-semibold text-[var(--text)]">Sačuvano: {productIds.length}</p><p className="mt-1 text-sm text-[var(--text-muted)]">{accountId ? "Favoriti se čuvaju na tvom nalogu." : <>Favoriti se čuvaju na ovom uređaju. <Link to="/prijava" className="font-semibold text-brand-500 hover:underline">Prijavi se da ih sačuvaš na nalogu.</Link></>}</p></div>
        {productIds.length > 0 && <button type="button" disabled={busy || status !== "ready"} onClick={() => { if (window.confirm("Obrisati sve proizvode iz favorita?")) void clear(); }} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm font-semibold text-[var(--text-muted)] hover:border-brand-500 hover:text-brand-500 disabled:opacity-50"><Trash2 size={16} /> Obriši favorite</button>}
      </div>
      {status === "loading" || status === "idle" || loading ? <div role="status" aria-label="Učitavanje favorita" className="grid min-h-[260px] place-items-center"><RefreshCw className="animate-spin text-brand-500" size={28} /></div>
        : error || loadError ? <div role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><p>{error ?? loadError}</p><button type="button" onClick={retry} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-500 px-5 py-3 font-semibold text-white"><RefreshCw size={17} /> Pokušaj ponovo</button></div>
        : productIds.length ? <>
          <ProductGrid products={products} />
          {missing.length > 0 && <div className="mt-5 space-y-3">{missing.map(id => <div key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"><span>Proizvod #{id} više nije dostupan.</span><button type="button" disabled={busy} onClick={() => void remove(id)} className="font-semibold text-brand-500 disabled:opacity-50">Ukloni iz favorita</button></div>)}</div>}
          {totalPages > 1 && <nav aria-label="Stranice favorita" className="mt-8 flex items-center justify-center gap-4 text-sm"><button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="rounded-lg border border-[var(--border)] px-4 py-2 disabled:opacity-40">Prethodna</button><span>{currentPage} / {totalPages}</span><button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="rounded-lg border border-[var(--border)] px-4 py-2 disabled:opacity-40">Sledeća</button></nav>}
        </> : <div className="brand-pattern grid min-h-[330px] place-items-center rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><div><Heart size={42} className="mx-auto text-brand-500" /><h2 className="font-brand mt-5 text-3xl">Još nemaš favorite</h2><p className="mt-3 text-sm text-[var(--text-muted)]">Klikni na srce pored proizvoda i pronaći ćeš ga ovde.</p><Link to="/proizvodi" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-3 text-sm font-bold text-white">Pronađi proizvode <ArrowRight size={17} /></Link></div></div>}
    </Container>
  </>;
}

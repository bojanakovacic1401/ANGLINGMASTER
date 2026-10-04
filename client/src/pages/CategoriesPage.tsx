import { PackageOpen } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { listAllProducts } from "@/features/products/product.service";
import { categoryHref, subcategoryHref, subcategoryKey, type ShopProduct } from "@/features/products/products.data";
import categoriesHero from "@/assets/lifestyle/categories-hero.webp";

export function CategoriesPage() {
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listAllProducts().then((result) => active && setProducts(result)).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const categories = useMemo(() => {
    const counts = products.reduce<Record<string, number>>((acc, product) => {
      for (const category of product.categories) acc[category] = (acc[category] ?? 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0], "sr"));
  }, [products]);
  const subcategories = useMemo(() => {
    const result = new Map<string, { category: string; name: string; count: number }>();
    for (const product of products) for (const item of product.subcategories) {
      const key = subcategoryKey(item); const existing = result.get(key);
      result.set(key, { ...item, count: (existing?.count ?? 0) + 1 });
    }
    return Array.from(result.values()).sort((a, b) => a.name.localeCompare(b.name, "sr"));
  }, [products]);

  return (
    <>
      <PageHero title="Kategorije" description="Pregled kategorija koje trenutno postoje u tvojoj prodavnici." backgroundImage={categoriesHero} />
      <Container className="py-10 sm:py-12 lg:py-14">
        {loading ? <div className="grid min-h-[320px] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div> : categories.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map(([category, count]) => (
              <article key={category} className="group rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-soft transition hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark"><Link to={categoryHref(category)} className="block">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-500/10 text-brand-500"><PackageOpen size={22} /></span>
                <h2 className="mt-8 text-xl font-black text-[var(--text)] group-hover:text-brand-500">{category}</h2>
                <p className="mt-2 text-sm text-[var(--text-muted)]">{count} {count === 1 ? "proizvod" : "proizvoda"}</p>
              </Link><div className="mt-4 flex flex-wrap gap-2">{subcategories.filter(s => s.category === category).map(item => <Link key={subcategoryKey(item)} to={subcategoryHref(item)} className="rounded-full border border-brand-500/30 px-3 py-1 text-xs font-bold text-brand-500 hover:bg-brand-500/10">{item.name} ({item.count})</Link>)}</div></article>
            ))}
          </div>
        ) : <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center"><p className="font-brand text-3xl text-[var(--text)]">Još nema kategorija</p><p className="mt-2 text-sm text-[var(--text-muted)]">Kategorije će se pojaviti kada dodaš proizvode kroz admin.</p></div>}
      </Container>
    </>
  );
}

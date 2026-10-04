import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ProductGrid } from "@/components/common/ProductGrid";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { Select } from "@/components/ui/Select";
import { ProductFilters } from "@/features/products/components/ProductFilters";
import productsHeroDark from "@/assets/lifestyle/products-hero-dark.png";
import productsHeroLight from "@/assets/lifestyle/products-hero-light.png";
import { listAllProducts, productErrorMessage, searchProducts } from "@/features/products/product.service";
import { normalizeCategory, subcategoryKey, type ShopProduct } from "@/features/products/products.data";

type Availability = "available" | "unavailable";
type SortOption = "newest" | "price-asc" | "price-desc" | "name";
type PageSize = 12 | 24;

export function ProductsPage() {
  const [searchParams] = useSearchParams();
  const rawCategoryFromUrl = searchParams.get("category")?.trim() ?? "";
  const categoryFromUrl = normalizeCategory(rawCategoryFromUrl) === "prihrana" ? "Primama" : rawCategoryFromUrl;
  const query = searchParams.get("q")?.trim() ?? "";
  const subcategoryFromUrl = searchParams.get("subcategory")?.trim() ?? "";

  const [sourceProducts, setSourceProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>(categoryFromUrl ? [categoryFromUrl] : []);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [sort, setSort] = useState<SortOption>("newest");
  const [pageSize, setPageSize] = useState<PageSize>(() => {
    if (typeof window === "undefined") return 12;
    return window.localStorage.getItem("anglingmaster-products-per-page") === "24" ? 24 : 12;
  });
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileDraftCategories, setMobileDraftCategories] = useState<string[]>([]);
  const [mobileDraftAvailability, setMobileDraftAvailability] = useState<Availability[]>([]);
  const [mobileDraftSubcategories, setMobileDraftSubcategories] = useState<string[]>([]);
  const [mobileDraftMinPrice, setMobileDraftMinPrice] = useState(0);
  const [mobileDraftMaxPrice, setMobileDraftMaxPrice] = useState(5000);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const request = query ? searchProducts(query) : listAllProducts();
    request
      .then((products) => {
        if (!active) return;
        setSourceProducts(products);
        const topPrice = products.reduce((max, product) => Math.max(max, product.price), 0);
        setMaxPrice(Math.max(5000, Math.ceil(topPrice / 500) * 500));
      })
      .catch((reason) => active && setError(productErrorMessage(reason)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [query]);

  const availableCategories = useMemo(
    () => Array.from(new Set(sourceProducts.flatMap((product) => product.categories).filter(Boolean))).sort((a, b) => a.localeCompare(b, "sr")),
    [sourceProducts],
  );
  const priceLimit = useMemo(() => Math.max(5000, Math.ceil(sourceProducts.reduce((max, product) => Math.max(max, product.price), 0) / 500) * 500), [sourceProducts]);
  const categoryCounts = useMemo(() => countBy(sourceProducts.flatMap((product) => product.categories)), [sourceProducts]);
  const allSubcategories = useMemo(() => Array.from(new Map(sourceProducts.flatMap(p => p.subcategories).map(s => [subcategoryKey(s), s])).values())
    .sort((a, b) => a.category.localeCompare(b.category, "sr") || a.name.localeCompare(b.name, "sr")), [sourceProducts]);
  const subcategoryCounts = useMemo(() => countBy(sourceProducts.flatMap(p => p.subcategories.map(subcategoryKey))), [sourceProducts]);
  const availabilityCounts = useMemo(() => ({
    available: sourceProducts.filter((product) => product.available).length,
    unavailable: sourceProducts.filter((product) => !product.available).length,
  }), [sourceProducts]);

  useEffect(() => {
    if (!categoryFromUrl) {
      setCategories([]);
      return;
    }
    const matchedCategory = availableCategories.find((category) => normalizeCategory(category) === normalizeCategory(categoryFromUrl));
    setCategories(matchedCategory ? [matchedCategory] : [categoryFromUrl]);
  }, [availableCategories, categoryFromUrl]);
  useEffect(() => {
    setSubcategories(categoryFromUrl && subcategoryFromUrl ? [subcategoryKey({ category: categoryFromUrl, name: subcategoryFromUrl })] : []);
  }, [categoryFromUrl, subcategoryFromUrl]);

  const filteredProducts = useMemo(() => {
    const normalizedSelectedCategories = categories.map((category) => normalizeCategory(category));
    const next = sourceProducts.filter((product) => {
      const categoryMatch = normalizedSelectedCategories.length === 0 || product.categories.some((productCategory) => normalizedSelectedCategories.includes(normalizeCategory(productCategory)));
      const subcategoryMatch = !subcategories.length || product.subcategories.some(s => subcategories.includes(subcategoryKey(s)));
      const availabilityMatch = availability.length === 0 || (availability.includes("available") && product.available) || (availability.includes("unavailable") && !product.available);
      const priceMatch = product.price >= minPrice && product.price <= maxPrice;
      return categoryMatch && subcategoryMatch && availabilityMatch && priceMatch;
    });

    return [...next].sort((a, b) => {
      if (sort === "price-asc") return a.price - b.price;
      if (sort === "price-desc") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name, "sr");
      const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
      const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
      return bTime - aTime;
    });
  }, [availability, categories, subcategories, maxPrice, minPrice, sort, sourceProducts]);

  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const activeFilterCount = categories.length + subcategories.length + availability.length + (minPrice > 0 ? 1 : 0) + (maxPrice < priceLimit ? 1 : 0);

  useEffect(() => { setPage(1); }, [categories, subcategories, availability, minPrice, maxPrice, sort, pageSize]);
  useEffect(() => {
    window.localStorage.setItem("anglingmaster-products-per-page", String(pageSize));
  }, [pageSize]);
  useEffect(() => {
    document.body.style.overflow = mobileFiltersOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileFiltersOpen]);

  const resetFilters = () => {
    setCategories([]);
    setSubcategories([]);
    setAvailability([]);
    setMinPrice(0);
    setMaxPrice(priceLimit);
  };

  const goToPage = (pageNumber: number) => {
    setPage(pageNumber);
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  };

  const openMobileFilters = () => {
    setMobileDraftCategories(categories);
    setMobileDraftSubcategories(subcategories);
    setMobileDraftAvailability(availability);
    setMobileDraftMinPrice(minPrice);
    setMobileDraftMaxPrice(maxPrice);
    setMobileFiltersOpen(true);
  };

  const closeMobileFilters = () => {
    setMobileFiltersOpen(false);
  };

  const applyMobileFilters = () => {
    setCategories(mobileDraftCategories);
    setSubcategories(mobileDraftSubcategories);
    setAvailability(mobileDraftAvailability);
    setMinPrice(mobileDraftMinPrice);
    setMaxPrice(mobileDraftMaxPrice);
    setMobileFiltersOpen(false);
  };

  const resetMobileDraftFilters = () => {
    setMobileDraftCategories([]);
    setMobileDraftSubcategories([]);
    setMobileDraftAvailability([]);
    setMobileDraftMinPrice(0);
    setMobileDraftMaxPrice(priceLimit);
  };

  const filtersProps = {
    availableCategories,
    categories,
    availableSubcategories: allSubcategories,
    subcategories,
    subcategoryCounts,
    onToggleSubcategory: (key: string) => {
      setSubcategories(current => toggleArrayItem(current, key));
      const item = allSubcategories.find(s => subcategoryKey(s) === key);
      if (item && !subcategories.includes(key) && !categories.some(c => normalizeCategory(c) === normalizeCategory(item.category))) {
        setCategories(current => [...current, item.category]);
      }
    },
    availability,
    minPrice,
    maxPrice,
    priceLimit,
    categoryCounts,
    availabilityCounts,
    onToggleCategory: (value: string) => {
      const next = toggleArrayItem(categories, value); setCategories(next);
      const visible = allSubcategories.filter(s => next.some(c => normalizeCategory(c) === normalizeCategory(s.category))).map(subcategoryKey);
      setSubcategories(current => current.filter(key => visible.includes(key)));
    },
    onToggleAvailability: (value: Availability) => setAvailability((current) => toggleArrayItem(current, value)),
    onMinPriceChange: (value: number) => setMinPrice(Math.min(value, maxPrice - 50)),
    onMaxPriceChange: (value: number) => setMaxPrice(Math.max(value, minPrice + 50)),
    onReset: resetFilters,
  };

  const mobileFiltersProps = {
    availableCategories,
    categories: mobileDraftCategories,
    availableSubcategories: allSubcategories,
    subcategories: mobileDraftSubcategories,
    subcategoryCounts,
    onToggleSubcategory: (key: string) => {
      setMobileDraftSubcategories(current => toggleArrayItem(current, key));
      const item = allSubcategories.find(s => subcategoryKey(s) === key);
      if (item && !mobileDraftSubcategories.includes(key) && !mobileDraftCategories.some(c => normalizeCategory(c) === normalizeCategory(item.category))) {
        setMobileDraftCategories(current => [...current, item.category]);
      }
    },
    availability: mobileDraftAvailability,
    minPrice: mobileDraftMinPrice,
    maxPrice: mobileDraftMaxPrice,
    priceLimit,
    categoryCounts,
    availabilityCounts,
    onToggleCategory: (value: string) => {
      const next = toggleArrayItem(mobileDraftCategories, value); setMobileDraftCategories(next);
      const visible = allSubcategories.filter(s => next.some(c => normalizeCategory(c) === normalizeCategory(s.category))).map(subcategoryKey);
      setMobileDraftSubcategories(current => current.filter(key => visible.includes(key)));
    },
    onToggleAvailability: (value: Availability) => setMobileDraftAvailability((current) => toggleArrayItem(current, value)),
    onMinPriceChange: (value: number) => setMobileDraftMinPrice(Math.min(value, mobileDraftMaxPrice - 50)),
    onMaxPriceChange: (value: number) => setMobileDraftMaxPrice(Math.max(value, mobileDraftMinPrice + 50)),
    onReset: resetMobileDraftFilters,
    onApply: applyMobileFilters,
  };

  return (
    <>
      <PageHero
        eyebrow=""
        title="Proizvodi"
        description={query ? `Rezultati pretrage za „${query}“.` : "Sve što vam je potrebno za uspešan ribolov na jednom mestu."}
        backgroundImageDark={productsHeroDark}
        backgroundImageLight={productsHeroLight}
        compact
        showProductsBreadcrumb
      />
      <Container className="catalog-container py-8 sm:py-10 lg:py-12">
        <div className="catalog-layout grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)]">
          <aside className="hidden self-start rounded-2xl border border-[var(--border)] bg-[var(--surface-filter)] p-5 shadow-sm lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
            <ProductFilters {...filtersProps} />
          </aside>
          <section className="min-w-0">
            <div className="catalog-toolbar mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <button type="button" onClick={openMobileFilters} className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--text)] lg:hidden">
                  <SlidersHorizontal size={17} /> Filteri
                  {activeFilterCount > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[10px] text-white">{activeFilterCount}</span> : null}
                </button>
                <p className="text-sm text-[var(--text-muted)]">Prikazano <strong className="text-[var(--text)]">{visibleProducts.length}</strong> od <strong className="text-[var(--text)]">{filteredProducts.length}</strong> proizvoda</p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-sm font-semibold text-[var(--text-muted)]">Prikaži:</span>
                  <div className="w-[105px]">
                    <Select
                      value={pageSize}
                      onChange={(event) => setPageSize(Number(event.target.value) as PageSize)}
                      aria-label="Broj proizvoda po stranici"
                    >
                      <option value={12}>12</option>
                      <option value={24}>24</option>
                    </Select>
                  </div>
                </div>
                <div className="w-full sm:w-[220px]">
                  <Select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} aria-label="Sortiraj proizvode">
                    <option value="newest">Najnoviji</option>
                    <option value="price-asc">Cena: niža prvo</option>
                    <option value="price-desc">Cena: viša prvo</option>
                    <option value="name">Naziv A–Z</option>
                  </Select>
                </div>
              </div>
            </div>

            {activeFilterCount > 0 ? (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {categories.map((value) => <FilterChip key={value} label={value} onRemove={() => filtersProps.onToggleCategory(value)} />)}
                {subcategories.map(key => <FilterChip key={key} label={allSubcategories.find(s => subcategoryKey(s) === key)?.name ?? subcategoryFromUrl} onRemove={() => setSubcategories(current => toggleArrayItem(current, key))} />)}
                {availability.map((value) => <FilterChip key={value} label={value === "available" ? "Na stanju" : "Nije na stanju"} onRemove={() => setAvailability((current) => toggleArrayItem(current, value))} />)}
                {minPrice > 0 || maxPrice < priceLimit ? <FilterChip label={`${minPrice}–${maxPrice} RSD`} onRemove={() => { setMinPrice(0); setMaxPrice(priceLimit); }} /> : null}
                <button type="button" onClick={resetFilters} className="px-2 text-xs font-bold text-brand-500 hover:text-brand-600">Obriši sve</button>
              </div>
            ) : null}

            {loading ? (
              <div className="grid min-h-[420px] place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-7 text-center"><p className="font-bold text-rose-500">{error}</p><button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-bold text-white">Pokušaj ponovo</button></div>
            ) : visibleProducts.length > 0 ? (
              <ProductGrid products={visibleProducts} className="catalog-product-grid lg:grid-cols-4" />
            ) : (
              <div className="brand-pattern grid min-h-[360px] place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><div><p className="font-brand text-3xl text-[var(--text)]">Nema proizvoda</p><p className="mt-2 text-sm text-[var(--text-muted)]">Promeni filtere ili pretragu.</p><button type="button" onClick={resetFilters} className="mt-5 rounded-xl bg-brand-500 px-5 py-3 text-sm font-bold text-white">Obriši filtere</button></div></div>
            )}

            {pageCount > 1 ? (
              <>
                <nav className="mt-8 hidden justify-center gap-2 sm:flex" aria-label="Paginacija proizvoda">
                  {Array.from({ length: pageCount }).map((_, index) => {
                    const pageNumber = index + 1;
                    const active = pageNumber === currentPage;
                    return <PageButton key={pageNumber} pageNumber={pageNumber} active={active} onClick={goToPage} />;
                  })}
                </nav>
                <nav className="mt-8 flex min-w-0 items-center justify-center gap-1.5 sm:hidden" aria-label="Paginacija proizvoda">
                  {mobilePageItems(currentPage, pageCount).map((item, index) =>
                    item === "ellipsis" ? (
                      <span key={`ellipsis-${index}`} aria-hidden="true" className="grid h-9 min-w-5 place-items-center px-0.5 text-sm font-bold text-[var(--text-muted)]">…</span>
                    ) : (
                      <PageButton key={item} pageNumber={item} active={item === currentPage} onClick={goToPage} mobile />
                    ),
                  )}
                </nav>
              </>
            ) : null}
          </section>
        </div>
      </Container>

      {mobileFiltersOpen ? (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="Filteri proizvoda">
          <button type="button" aria-label="Zatvori filtere" className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={closeMobileFilters} />
          <aside className="absolute inset-y-0 left-0 w-[min(90vw,360px)] overflow-y-auto border-r border-[var(--border)] bg-[var(--surface-filter)] p-5 shadow-2xl"><ProductFilters {...mobileFiltersProps} onClose={closeMobileFilters} /></aside>
        </div>
      ) : null}
    </>
  );
}


function PageButton({ pageNumber, active, onClick, mobile = false }: { pageNumber: number; active: boolean; onClick: (pageNumber: number) => void; mobile?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onClick(pageNumber)}
      aria-current={active ? "page" : undefined}
      className={`grid place-items-center rounded-lg border font-bold transition ${mobile ? "h-9 min-w-9 px-2 text-xs" : "h-10 min-w-10 px-3 text-sm"} ${active ? "border-brand-500 bg-brand-500 text-white" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-brand-500 hover:text-brand-500"}`}
    >
      {pageNumber}
    </button>
  );
}

function mobilePageItems(currentPage: number, pageCount: number): Array<number | "ellipsis"> {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);

  const start = Math.max(1, currentPage - 1);
  const end = Math.min(pageCount, currentPage + 2);
  const visible = Array.from({ length: end - start + 1 }, (_, index) => start + index);
  const items: Array<number | "ellipsis"> = [...visible];

  if (end < pageCount - 1) items.push("ellipsis");
  if (end < pageCount) items.push(pageCount);

  return items;
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return <button type="button" onClick={onRemove} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-brand-500/35 bg-brand-500/10 px-3 text-xs font-bold text-brand-600 transition hover:border-brand-500 dark:text-brand-400">{label}<X size={13} /></button>;
}
function toggleArrayItem<T>(items: T[], value: T) { return items.includes(value) ? items.filter((item) => item !== value) : [...items, value]; }
function countBy(values: string[]) { return values.reduce<Record<string, number>>((acc, value) => { acc[value] = (acc[value] ?? 0) + 1; return acc; }, {}); }

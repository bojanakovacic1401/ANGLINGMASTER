import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ProductGrid } from "@/components/common/ProductGrid";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { Select } from "@/components/ui/Select";
import { ProductFilters } from "@/features/products/components/ProductFilters";
import {
  productAromas,
  productCategories,
  shopProducts,
  type ProductCategory,
} from "@/features/products/products.data";

const PAGE_SIZE = 8;
const PRICE_LIMIT = 5000;

type Availability = "available" | "unavailable";
type SortOption = "popular" | "price-asc" | "price-desc" | "name";

export function ProductsPage() {
  const [searchParams] = useSearchParams();
  const categoryFromUrl = searchParams.get("category") as ProductCategory | null;
  const validCategory = productCategories.some((category) => category.value === categoryFromUrl) ? categoryFromUrl : null;

  const [categories, setCategories] = useState<ProductCategory[]>(validCategory ? [validCategory] : []);
  const [aromas, setAromas] = useState<string[]>([]);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(PRICE_LIMIT);
  const [sort, setSort] = useState<SortOption>("popular");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const categoryCounts = useMemo(() => countBy(shopProducts.map((product) => product.category)), []);
  const aromaCounts = useMemo(() => countBy(shopProducts.map((product) => product.aroma)), []);
  const availabilityCounts = useMemo(
    () => ({
      available: shopProducts.filter((product) => product.available).length,
      unavailable: shopProducts.filter((product) => !product.available).length,
    }),
    [],
  );

  const filteredProducts = useMemo(() => {
    const next = shopProducts.filter((product) => {
      const categoryMatch = categories.length === 0 || categories.includes(product.category);
      const aromaMatch = aromas.length === 0 || aromas.includes(product.aroma);
      const availabilityMatch =
        availability.length === 0 ||
        (availability.includes("available") && product.available) ||
        (availability.includes("unavailable") && !product.available);
      const priceMatch = product.price >= minPrice && product.price <= maxPrice;
      return categoryMatch && aromaMatch && availabilityMatch && priceMatch;
    });

    return [...next].sort((a, b) => {
      if (sort === "price-asc") return a.price - b.price;
      if (sort === "price-desc") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name, "sr");
      return b.popularity - a.popularity;
    });
  }, [aromas, availability, categories, maxPrice, minPrice, sort]);

  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = filteredProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const activeFilterCount = categories.length + aromas.length + availability.length + (minPrice > 0 ? 1 : 0) + (maxPrice < PRICE_LIMIT ? 1 : 0);

  useEffect(() => {
    setPage(1);
  }, [categories, aromas, availability, minPrice, maxPrice, sort]);

  useEffect(() => {
    document.body.style.overflow = mobileFiltersOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileFiltersOpen]);

  const toggleCategory = (value: ProductCategory) =>
    setCategories((current) => toggleArrayItem(current, value));
  const toggleAroma = (value: string) => setAromas((current) => toggleArrayItem(current, value));
  const toggleAvailability = (value: Availability) =>
    setAvailability((current) => toggleArrayItem(current, value));

  const resetFilters = () => {
    setCategories([]);
    setAromas([]);
    setAvailability([]);
    setMinPrice(0);
    setMaxPrice(PRICE_LIMIT);
  };

  const filtersProps = {
    categories,
    aromas,
    availability,
    minPrice,
    maxPrice,
    categoryCounts,
    aromaCounts,
    availabilityCounts,
    onToggleCategory: toggleCategory,
    onToggleAroma: toggleAroma,
    onToggleAvailability: toggleAvailability,
    onMinPriceChange: (value: number) => setMinPrice(Math.min(value, maxPrice - 50)),
    onMaxPriceChange: (value: number) => setMaxPrice(Math.max(value, minPrice + 50)),
    onReset: resetFilters,
  };

  return (
    <>
      <PageHero title="Proizvodi" description="Sve što vam je potrebno za uspešan ribolov na jednom mestu." />

      <Container className="py-8 sm:py-10 lg:py-12">
        <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)]">
          <aside className="hidden self-start rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm lg:block">
            <ProductFilters {...filtersProps} />
          </aside>

          <section className="min-w-0">
            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--text)] lg:hidden"
                >
                  <SlidersHorizontal size={17} />
                  Filteri
                  {activeFilterCount > 0 ? (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[10px] text-white">
                      {activeFilterCount}
                    </span>
                  ) : null}
                </button>

                <p className="text-sm text-[var(--text-muted)]">
                  Prikazano <strong className="text-[var(--text)]">{visibleProducts.length}</strong> od{" "}
                  <strong className="text-[var(--text)]">{filteredProducts.length}</strong> proizvoda
                </p>
              </div>

              <div className="w-full sm:w-[220px]">
                <Select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} aria-label="Sortiraj proizvode">
                  <option value="popular">Najpopularniji</option>
                  <option value="price-asc">Cena: niža prvo</option>
                  <option value="price-desc">Cena: viša prvo</option>
                  <option value="name">Naziv A–Z</option>
                </Select>
              </div>
            </div>

            {activeFilterCount > 0 ? (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {categories.map((value) => (
                  <FilterChip
                    key={value}
                    label={productCategories.find((category) => category.value === value)?.label ?? value}
                    onRemove={() => toggleCategory(value)}
                  />
                ))}
                {aromas.map((value) => (
                  <FilterChip key={value} label={value} onRemove={() => toggleAroma(value)} />
                ))}
                {availability.map((value) => (
                  <FilterChip
                    key={value}
                    label={value === "available" ? "Na stanju" : "Nije na stanju"}
                    onRemove={() => toggleAvailability(value)}
                  />
                ))}
                {minPrice > 0 || maxPrice < PRICE_LIMIT ? (
                  <FilterChip label={`${minPrice}–${maxPrice} RSD`} onRemove={() => { setMinPrice(0); setMaxPrice(PRICE_LIMIT); }} />
                ) : null}
                <button type="button" onClick={resetFilters} className="px-2 text-xs font-bold text-brand-500 hover:text-brand-600">
                  Obriši sve
                </button>
              </div>
            ) : null}

            {visibleProducts.length > 0 ? (
              <ProductGrid products={visibleProducts} className="lg:grid-cols-3 2xl:grid-cols-4" />
            ) : (
              <div className="brand-pattern grid min-h-[360px] place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                <div>
                  <p className="font-brand text-3xl font-black italic text-[var(--text)]">Nema proizvoda</p>
                  <p className="mt-2 text-sm text-[var(--text-muted)]">Promeni ili obriši filtere da vidiš ostatak ponude.</p>
                  <button type="button" onClick={resetFilters} className="mt-5 rounded-xl bg-brand-500 px-5 py-3 text-sm font-bold text-white hover:bg-brand-600">
                    Obriši filtere
                  </button>
                </div>
              </div>
            )}

            {pageCount > 1 ? (
              <nav className="mt-8 flex justify-center gap-2" aria-label="Paginacija proizvoda">
                {Array.from({ length: pageCount }).map((_, index) => {
                  const pageNumber = index + 1;
                  const active = pageNumber === currentPage;
                  return (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => setPage(pageNumber)}
                      aria-current={active ? "page" : undefined}
                      className={`grid h-10 min-w-10 place-items-center rounded-lg border px-3 text-sm font-bold transition ${
                        active
                          ? "border-brand-500 bg-brand-500 text-white"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-brand-500 hover:text-brand-500"
                      }`}
                    >
                      {pageNumber}
                    </button>
                  );
                })}
              </nav>
            ) : null}
          </section>
        </div>
      </Container>

      {mobileFiltersOpen ? (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="Filteri proizvoda">
          <button
            type="button"
            aria-label="Zatvori filtere"
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[min(90vw,360px)] overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
            <ProductFilters {...filtersProps} onClose={() => setMobileFiltersOpen(false)} />
          </aside>
        </div>
      ) : null}
    </>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-brand-500/35 bg-brand-500/10 px-3 text-xs font-bold text-brand-600 transition hover:border-brand-500 dark:text-brand-400"
    >
      {label}
      <X size={13} />
    </button>
  );
}

function toggleArrayItem<T>(items: T[], value: T) {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value];
}

function countBy(values: string[]) {
  return values.reduce<Record<string, number>>((accumulator, value) => {
    accumulator[value] = (accumulator[value] ?? 0) + 1;
    return accumulator;
  }, {});
}

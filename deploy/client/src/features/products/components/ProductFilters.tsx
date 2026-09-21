import { RotateCcw, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { ProductCategory } from "../products.data";
import { productAromas, productCategories } from "../products.data";
import { Checkbox } from "@/components/ui/Checkbox";

type Counts = Record<string, number>;

type ProductFiltersProps = {
  categories: ProductCategory[];
  aromas: string[];
  availability: ("available" | "unavailable")[];
  minPrice: number;
  maxPrice: number;
  categoryCounts: Counts;
  aromaCounts: Counts;
  availabilityCounts: Counts;
  onToggleCategory: (value: ProductCategory) => void;
  onToggleAroma: (value: string) => void;
  onToggleAvailability: (value: "available" | "unavailable") => void;
  onMinPriceChange: (value: number) => void;
  onMaxPriceChange: (value: number) => void;
  onReset: () => void;
  onClose?: () => void;
};

const PRICE_LIMIT = 5000;

export function ProductFilters({
  categories,
  aromas,
  availability,
  minPrice,
  maxPrice,
  categoryCounts,
  aromaCounts,
  availabilityCounts,
  onToggleCategory,
  onToggleAroma,
  onToggleAvailability,
  onMinPriceChange,
  onMaxPriceChange,
  onReset,
  onClose,
}: ProductFiltersProps) {
  const minPercent = Math.max(0, Math.min(100, (minPrice / PRICE_LIMIT) * 100));
  const maxPercent = Math.max(0, Math.min(100, (maxPrice / PRICE_LIMIT) * 100));

  return (
    <div className="product-filter-panel">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <h2 className="text-lg font-extrabold text-[var(--text)]">Filteri</h2>
        {onClose ? (
          <button type="button" onClick={onClose} className="icon-button -mr-2" aria-label="Zatvori filtere">
            <X size={19} />
          </button>
        ) : null}
      </div>

      <FilterSection title="Kategorije">
        <div className="grid gap-3">
          {productCategories.map((category) => (
            <Checkbox
              key={category.value}
              checked={categories.includes(category.value)}
              onChange={() => onToggleCategory(category.value)}
              label={
                <span className="flex w-full items-center justify-between gap-4">
                  <span>{category.label}</span>
                  <span className="text-xs text-[var(--text-muted)]">{categoryCounts[category.value] ?? 0}</span>
                </span>
              }
              className="w-full [&>span:last-child]:w-full"
            />
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Cena (RSD)">
        <div className="product-price-range" style={{ "--range-start": `${minPercent}%`, "--range-end": `${maxPercent}%` } as CSSProperties}>
          <div className="product-price-range-track" />
          <input
            type="range"
            min="0"
            max={PRICE_LIMIT}
            step="50"
            value={minPrice}
            aria-label="Minimalna cena"
            onChange={(event) => onMinPriceChange(Math.min(Number(event.target.value), maxPrice - 50))}
          />
          <input
            type="range"
            min="0"
            max={PRICE_LIMIT}
            step="50"
            value={maxPrice}
            aria-label="Maksimalna cena"
            onChange={(event) => onMaxPriceChange(Math.max(Number(event.target.value), minPrice + 50))}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <PriceInput label="Od" value={minPrice} onChange={onMinPriceChange} />
          <PriceInput label="Do" value={maxPrice} onChange={onMaxPriceChange} />
        </div>
      </FilterSection>

      <FilterSection title="Aroma / ukus">
        <div className="grid gap-3">
          {productAromas.map((aroma) => (
            <Checkbox
              key={aroma}
              checked={aromas.includes(aroma)}
              onChange={() => onToggleAroma(aroma)}
              label={
                <span className="flex w-full items-center justify-between gap-4">
                  <span>{aroma}</span>
                  <span className="text-xs text-[var(--text-muted)]">{aromaCounts[aroma] ?? 0}</span>
                </span>
              }
              className="w-full [&>span:last-child]:w-full"
            />
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Dostupnost">
        <div className="grid gap-3">
          <Checkbox
            checked={availability.includes("available")}
            onChange={() => onToggleAvailability("available")}
            label={
              <span className="flex w-full items-center justify-between gap-4">
                <span>Na stanju</span>
                <span className="text-xs text-[var(--text-muted)]">{availabilityCounts.available ?? 0}</span>
              </span>
            }
            className="w-full [&>span:last-child]:w-full"
          />
          <Checkbox
            checked={availability.includes("unavailable")}
            onChange={() => onToggleAvailability("unavailable")}
            label={
              <span className="flex w-full items-center justify-between gap-4">
                <span>Nije na stanju</span>
                <span className="text-xs text-[var(--text-muted)]">{availabilityCounts.unavailable ?? 0}</span>
              </span>
            }
            className="w-full [&>span:last-child]:w-full"
          />
        </div>
      </FilterSection>

      <button
        type="button"
        onClick={onReset}
        className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500"
      >
        <RotateCcw size={16} />
        Obriši filtere
      </button>
    </div>
  );
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-[var(--border)] py-5 last:border-b-0">
      <h3 className="mb-4 text-sm font-extrabold text-[var(--text)]">{title}</h3>
      {children}
    </section>
  );
}

function PriceInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{label}</span>
      <input
        type="number"
        min="0"
        max={PRICE_LIMIT}
        step="50"
        value={value}
        onChange={(event) => onChange(Math.max(0, Math.min(PRICE_LIMIT, Number(event.target.value))))}
        className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)] outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10"
      />
    </label>
  );
}

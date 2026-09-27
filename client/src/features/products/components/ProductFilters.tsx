import { RotateCcw, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Checkbox } from "@/components/ui/Checkbox";

type Counts = Record<string, number>;

type ProductFiltersProps = {
  availableCategories: string[];
  categories: string[];
  availability: ("available" | "unavailable")[];
  minPrice: number;
  maxPrice: number;
  priceLimit: number;
  categoryCounts: Counts;
  availabilityCounts: Counts;
  onToggleCategory: (value: string) => void;
  onToggleAvailability: (value: "available" | "unavailable") => void;
  onMinPriceChange: (value: number) => void;
  onMaxPriceChange: (value: number) => void;
  onReset: () => void;
  onApply?: () => void;
  onClose?: () => void;
};

export function ProductFilters({
  availableCategories,
  categories,
  availability,
  minPrice,
  maxPrice,
  priceLimit,
  categoryCounts,
  availabilityCounts,
  onToggleCategory,
  onToggleAvailability,
  onMinPriceChange,
  onMaxPriceChange,
  onReset,
  onApply,
  onClose,
}: ProductFiltersProps) {
  const safeLimit = Math.max(500, priceLimit);
  const minPercent = Math.max(0, Math.min(100, (minPrice / safeLimit) * 100));
  const maxPercent = Math.max(0, Math.min(100, (maxPrice / safeLimit) * 100));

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
          {availableCategories.map((category) => (
            <Checkbox
              key={category}
              checked={categories.includes(category)}
              onChange={() => onToggleCategory(category)}
              label={
                <span className="flex w-full items-center justify-between gap-4">
                  <span>{category}</span>
                  <span className="text-xs text-[var(--text-muted)]">{categoryCounts[category] ?? 0}</span>
                </span>
              }
              className="w-full [&>span:last-child]:w-full"
            />
          ))}
          {!availableCategories.length ? <p className="text-xs text-[var(--text-muted)]">Nema dostupnih kategorija.</p> : null}
        </div>
      </FilterSection>

      <FilterSection title="Cena (RSD)">
        <div className="product-price-range" style={{ "--range-start": `${minPercent}%`, "--range-end": `${maxPercent}%` } as CSSProperties}>
          <div className="product-price-range-track" />
          <input
            type="range"
            min="0"
            max={safeLimit}
            step="50"
            value={Math.min(minPrice, safeLimit)}
            aria-label="Minimalna cena"
            onChange={(event) => onMinPriceChange(Math.min(Number(event.target.value), maxPrice - 50))}
          />
          <input
            type="range"
            min="0"
            max={safeLimit}
            step="50"
            value={Math.min(maxPrice, safeLimit)}
            aria-label="Maksimalna cena"
            onChange={(event) => onMaxPriceChange(Math.max(Number(event.target.value), minPrice + 50))}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <PriceInput label="Od" value={minPrice} max={safeLimit} onChange={onMinPriceChange} />
          <PriceInput label="Do" value={maxPrice} max={safeLimit} onChange={onMaxPriceChange} />
        </div>
      </FilterSection>

      <FilterSection title="Dostupnost">
        <div className="grid gap-3">
          <Checkbox
            checked={availability.includes("available")}
            onChange={() => onToggleAvailability("available")}
            label={<span className="flex w-full items-center justify-between gap-4"><span>Na stanju</span><span className="text-xs text-[var(--text-muted)]">{availabilityCounts.available ?? 0}</span></span>}
            className="w-full [&>span:last-child]:w-full"
          />
          <Checkbox
            checked={availability.includes("unavailable")}
            onChange={() => onToggleAvailability("unavailable")}
            label={<span className="flex w-full items-center justify-between gap-4"><span>Nije na stanju</span><span className="text-xs text-[var(--text-muted)]">{availabilityCounts.unavailable ?? 0}</span></span>}
            className="w-full [&>span:last-child]:w-full"
          />
        </div>
      </FilterSection>

      {onApply ? (
        <button
          type="button"
          onClick={onApply}
          className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand-500 px-4 text-sm font-black text-white shadow-[0_8px_22px_rgba(253,117,47,0.25)] transition hover:bg-brand-600"
        >
          Primeni filtere
        </button>
      ) : null}

      <button type="button" onClick={onReset} className={`${onApply ? "mt-3" : "mt-5"} inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500`}>
        <RotateCcw size={16} /> Obriši filtere
      </button>
    </div>
  );
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="border-b border-[var(--border)] py-5 last:border-b-0"><h3 className="mb-4 text-sm font-extrabold text-[var(--text)]">{title}</h3>{children}</section>;
}

function PriceInput({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  return (
    <label>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{label}</span>
      <input type="number" min="0" max={max} step="50" value={value} onChange={(event) => onChange(Math.max(0, Math.min(max, Number(event.target.value))))} className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)] outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10" />
    </label>
  );
}

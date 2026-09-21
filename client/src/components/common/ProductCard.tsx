import { ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { useCartStore } from "@/features/cart/cart.store";
import { formatPrice } from "@/utils/formatPrice";

type ProductCardProps = {
  id: number;
  name: string;
  sku: string;
  price: number;
  href: string;
  images?: string[];
  coverLight?: string | null;
  coverDark?: string | null;
  available: boolean;
  stock: number;
  variants?: Array<{ id: number }>;
};

export function ProductCard({ id, name, sku, price, href, images = [], coverLight, coverDark, available, stock, variants = [] }: ProductCardProps) {
  const addItem = useCartStore((state) => state.addItem);

  // Admin convention: sort order 0 = LIGHT cover, 1 = DARK cover.
  // Keep both theme covers mounted and let the root .dark class decide which one is visible.
  // This avoids a stale image when React Router unmounts/remounts the page during navigation.
  const fallbackCover = images[0];
  const lightCover = coverLight ?? coverDark ?? fallbackCover;
  const darkCover = coverDark ?? coverLight ?? fallbackCover;
  const hasDistinctThemeCovers = Boolean(lightCover && darkCover && lightCover !== darkCover);
  const hasVariants = variants.length > 0;

  return (
    <article className="group overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark">
      <Link to={href} className="block" aria-label={`Otvori proizvod ${name}`}>
        <div className="product-image-placeholder relative aspect-[1.07/1] overflow-hidden border-b border-[var(--border)]">
          {lightCover ? (
            <>
              <img src={lightCover} alt={name} className={`relative z-[2] h-full w-full object-cover object-center ${hasDistinctThemeCovers ? "dark:hidden" : ""}`} loading="lazy" />
              {hasDistinctThemeCovers && darkCover ? <img src={darkCover} alt={name} className="relative z-[2] hidden h-full w-full object-cover object-center dark:block" loading="lazy" /> : null}
            </>
          ) : <div className="absolute inset-0 grid place-items-center"><span className="font-brand text-4xl text-[var(--text)]/35">AM</span></div>}
          {!available ? <span className="absolute left-3 top-3 z-[3] rounded-full border border-rose-500/25 bg-[var(--surface-alpha)] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-rose-500 backdrop-blur-sm">Nije na stanju</span> : null}
        </div>
      </Link>

      <div className="p-4 sm:p-5">
        <Link to={href} className="block"><h3 className="min-h-[48px] text-sm font-bold leading-6 text-[var(--text)] transition group-hover:text-brand-500 sm:text-[15px]">{name}</h3></Link>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{hasVariants ? `${variants.length} varijanti` : `SKU: ${sku}`}</p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-lg font-extrabold text-brand-500">{hasVariants ? "od " : ""}{formatPrice(price)}</span>
          {hasVariants ? (
            <Link to={href} className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600" aria-label={`Izaberi varijantu za ${name}`}><ShoppingCart size={18} strokeWidth={2} /></Link>
          ) : (
            <button type="button" onClick={() => addItem(id, null, 1)} disabled={!available} className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40" aria-label={available ? `Dodaj ${name} u korpu` : `${name} nije na stanju`}><ShoppingCart size={18} strokeWidth={2} /></button>
          )}
        </div>
      </div>
    </article>
  );
}

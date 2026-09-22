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

export function ProductCard({ id, name, sku, price, href, images = [], coverLight, coverDark, available, variants = [] }: ProductCardProps) {
  const addItem = useCartStore((state) => state.addItem);

  // Admin convention: sort order 0 = LIGHT cover, 1 = DARK cover.
  const fallbackCover = images[0];
  const lightCover = coverLight ?? coverDark ?? fallbackCover;
  const darkCover = coverDark ?? coverLight ?? fallbackCover;
  const hasDistinctThemeCovers = Boolean(lightCover && darkCover && lightCover !== darkCover);
  const hasVariants = variants.length > 0;

  return (
    <article className="product-card group flex h-full flex-col overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark">
      <Link to={href} className="block" aria-label={`Otvori proizvod ${name}`}>
        <div className="product-image-placeholder relative aspect-square overflow-hidden border-b border-[var(--border)]">
          {lightCover ? (
            <>
              <img src={lightCover} alt={name} className={`product-card-image relative z-[2] h-full w-full object-contain object-center ${hasDistinctThemeCovers ? "dark:hidden" : ""}`} loading="lazy" />
              {hasDistinctThemeCovers && darkCover ? <img src={darkCover} alt={name} className="product-card-image relative z-[2] hidden h-full w-full object-contain object-center dark:block" loading="lazy" /> : null}
            </>
          ) : <div className="absolute inset-0 grid place-items-center"><span className="font-brand text-4xl text-[var(--text)]/35">AM</span></div>}
          {!available ? <span className="absolute left-3 top-3 z-[3] rounded-full border border-rose-500/25 bg-[var(--surface-alpha)] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-rose-500 backdrop-blur-sm">Nije na stanju</span> : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Link to={href} className="block">
          <h3 className="product-title-clamp min-h-[44px] text-sm font-bold leading-[1.45] text-[var(--text)] sm:text-[15px]">{name}</h3>
        </Link>
        <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.11em] text-[var(--text-muted)] opacity-60">{hasVariants ? `${variants.length} varijanti` : `SKU: ${sku}`}</p>

        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <span className="text-lg font-extrabold text-brand-500 drop-shadow-[0_0_10px_rgba(255,122,26,0.18)]">{hasVariants ? "od " : ""}{formatPrice(price)}</span>
          {hasVariants ? (
            <Link to={href} className="brand-action-glow grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600" aria-label={`Izaberi varijantu za ${name}`}><ShoppingCart size={18} strokeWidth={2} /></Link>
          ) : (
            <button type="button" onClick={() => addItem(id, null, 1)} disabled={!available} className="brand-action-glow grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none" aria-label={available ? `Dodaj ${name} u korpu` : `${name} nije na stanju`}><ShoppingCart size={18} strokeWidth={2} /></button>
          )}
        </div>
      </div>
    </article>
  );
}

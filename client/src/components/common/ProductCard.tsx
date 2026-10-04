import { WishlistButton } from "@/features/wishlist/WishlistButton";
import { ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { useCartStore } from "@/features/cart/cart.store";
import { formatPrice } from "@/utils/formatPrice";

type ProductCardProps = {
  id: number;
  name: string;
  sku: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  href: string;
  images?: string[];
  coverLight?: string | null;
  coverDark?: string | null;
  available: boolean;
  stock: number;
  variants?: Array<{ id: number }>;
  compact?: boolean;
};

import { useAuthStore } from "@/features/auth/auth.store";

export function ProductCard({
  id,
  name,
  sku,
  price,
  originalPrice,
  discountPercent = 0,
  href,
  images = [],
  coverLight,
  coverDark,
  available,
  variants = [],
  compact = false,
}: ProductCardProps) {
  const addItem = useCartStore((state) => state.addItem);

  const fallbackCover = images[0];
  const lightCover = coverLight ?? coverDark ?? fallbackCover;
  const darkCover = coverDark ?? coverLight ?? fallbackCover;
  const hasDistinctThemeCovers = Boolean(lightCover && darkCover && lightCover !== darkCover);
  const wholesale = useAuthStore(s => s.user?.customerType === "wholesale");
  const hasVariants = variants.length > 0;
  const hasDiscount = discountPercent > 0 && originalPrice !== undefined && originalPrice > price;

  return (
    <article
      className={`product-card group relative flex h-full flex-col overflow-hidden border ${
        compact
          ? "rounded-[7px] border-[#32373c] bg-[#080a0c] shadow-none"
          : "rounded-[18px] border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark"
      }`}
    >
      <WishlistButton productId={id} name={name} className={`absolute z-10 ${compact ? "right-2 top-2" : "right-3 top-3"}`} />
      <Link to={href} className="block" aria-label={`Otvori proizvod ${name}`}>
        <div
          className={`product-image-placeholder relative overflow-hidden border-b ${
            compact
              ? "aspect-[1.12/1] border-[#32373c] bg-[#0b0d0f]"
              : "aspect-square border-[var(--border)]"
          }`}
        >
          {lightCover ? (
            <>
              <img
                src={lightCover}
                alt={name}
                className={`product-card-image absolute inset-0 z-[2] h-full w-full object-cover object-center ${hasDistinctThemeCovers ? "dark:hidden" : ""}`}
                loading="lazy"
              />
              {hasDistinctThemeCovers && darkCover ? (
                <img
                  src={darkCover}
                  alt={name}
                  className="product-card-image absolute inset-0 z-[2] hidden h-full w-full object-cover object-center dark:block"
                  loading="lazy"
                />
              ) : null}
            </>
          ) : (
            <div className="absolute inset-0 grid place-items-center">
              <span className="font-brand text-4xl text-[var(--text)]/35">AM</span>
            </div>
          )}

          {!available ? (
            <span
              className={`absolute z-[3] rounded-full border border-rose-500/25 bg-[var(--surface-alpha)] font-black uppercase tracking-[0.12em] text-rose-500 backdrop-blur-sm ${
                compact ? "left-2 top-2 px-1.5 py-0.5 text-[8px]" : "left-3 top-3 px-2.5 py-1 text-[10px]"
              }`}
            >
              Nije na stanju
            </span>
          ) : null}
        </div>
      </Link>

      <div className={`product-card-body flex flex-1 flex-col ${compact ? "px-2.5 pb-2.5 pt-2" : "p-4 sm:p-5"}`}>
        <Link to={href} className="block">
          <h3
            className={`product-title-clamp ${
              compact
                ? "min-h-[36px] text-[13.5px] font-semibold leading-[1.32] text-[#f2f4f5]"
                : "min-h-[44px] text-sm font-bold leading-[1.45] text-[var(--text)] sm:text-[15px]"
            }`}
          >
            {name}
          </h3>
        </Link>

        <p
          className={`uppercase text-[#8b949c] ${
            compact
              ? "mt-1.5 text-[9px] font-medium tracking-[0.065em]"
              : "mt-1.5 text-[10px] font-semibold tracking-[0.11em] opacity-60"
          }`}
        >
          {wholesale ? "B2B · cena po komadu" : hasVariants ? `${variants.length} varijanti` : `SKU: ${sku}`}
        </p>

        <div className={`product-card-purchase mt-auto flex items-end justify-between ${compact ? "gap-2 pt-2.5" : "gap-3 pt-5"}`}>
          <div className="min-w-0">
            {hasDiscount && originalPrice !== undefined ? (
              <div className={`${compact ? "mb-1 text-[10px]" : "mb-1 text-xs"} font-bold text-[#8b949c] line-through`}>
                {hasVariants ? "od " : ""}{formatPrice(originalPrice)}
              </div>
            ) : null}

            <div className={`flex flex-wrap items-center ${compact ? "gap-1.5" : "gap-2"}`}>
              <span
                className={
                  hasDiscount
                    ? compact
                      ? "product-card-price text-[18px] font-black leading-none text-[#ff6a2a] drop-shadow-[0_0_10px_rgba(255,92,42,0.2)]"
                      : "product-card-price text-xl font-black text-[#ff5a2f] drop-shadow-[0_0_14px_rgba(255,90,47,0.3)]"
                    : compact
                      ? "product-card-price text-[15px] font-bold leading-none text-white"
                      : "product-card-price text-lg font-extrabold text-brand-500 drop-shadow-[0_0_10px_rgba(253,117,47,0.18)]"
                }
              >
                {hasVariants ? "od " : ""}
                {formatPrice(price)}
              </span>

              {hasDiscount ? (
                <span
                  className={`inline-flex items-center justify-center rounded-full border border-white/15 bg-gradient-to-r from-[#d80022] via-[#f12828] to-[#ff5a1f] font-black leading-none text-white shadow-[0_8px_20px_rgba(232,44,35,0.38)] ${
                    compact
                      ? "min-w-[50px] px-2 py-1 text-[10px]"
                      : "min-w-[64px] px-3 py-1.5 text-[13px]"
                  }`}
                >
                  -{discountPercent}%
                </span>
              ) : null}
            </div>
          </div>

          {hasVariants || wholesale ? (
            <Link
              to={href}
              className={
                compact
                  ? "product-card-action grid h-8 w-8 shrink-0 place-items-center rounded-[5px] border border-[#353a3f] bg-black text-brand-500 transition hover:border-brand-500 hover:bg-[#111315]"
                  : "product-card-action brand-action-glow grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600"
              }
              aria-label={`Izaberi varijantu za ${name}`}
            >
              <ShoppingCart size={compact ? 15 : 18} strokeWidth={2.2} /><span>{available ? "Odaberi opciju" : "Pogledaj opcije"}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => addItem(id, null, 1)}
              disabled={!available}
              className={
                compact
                  ? "product-card-action grid h-8 w-8 shrink-0 place-items-center rounded-[5px] border border-[#353a3f] bg-black text-brand-500 transition hover:border-brand-500 hover:bg-[#111315] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-40"
                  : "product-card-action brand-action-glow grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              }
              aria-label={available ? `Dodaj ${name} u korpu` : `${name} nije na stanju`}
            >
              <ShoppingCart size={compact ? 15 : 18} strokeWidth={2.2} /><span>{available ? "Dodaj u korpu" : "Nije na stanju"}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

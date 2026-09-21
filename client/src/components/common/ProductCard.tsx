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
  available: boolean;
  stock: number;
};

export function ProductCard({ id, name, sku, price, href, images = [], available, stock }: ProductCardProps) {
  const addItem = useCartStore((state) => state.addItem);
  const cover = images[0];

  return (
    <article className="group overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark">
      <Link to={href} className="block" aria-label={`Otvori proizvod ${name}`}>
        <div className="product-image-placeholder relative aspect-[1.07/1] border-b border-[var(--border)]">
          {cover ? (
            <img src={cover} alt={name} className="relative z-[2] h-full w-full object-contain p-3" loading="lazy" />
          ) : (
            <div className="absolute inset-0 grid place-items-center">
              <span className="font-brand text-4xl text-[var(--text)]/35">AM</span>
            </div>
          )}
          {!available ? (
            <span className="absolute left-3 top-3 z-[3] rounded-full border border-rose-500/25 bg-[var(--surface-alpha)] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-rose-500 backdrop-blur-sm">
              Nije na stanju
            </span>
          ) : null}
        </div>
      </Link>

      <div className="p-4 sm:p-5">
        <Link to={href} className="block">
          <h3 className="min-h-[48px] text-sm font-bold leading-6 text-[var(--text)] transition group-hover:text-brand-500 sm:text-[15px]">{name}</h3>
        </Link>
        <p className="mt-1 text-xs text-[var(--text-muted)]">SKU: {sku} · {stock} kom</p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-lg font-extrabold text-brand-500">{formatPrice(price)}</span>
          <button
            type="button"
            onClick={() => addItem(id)}
            disabled={!available}
            className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={available ? `Dodaj ${name} u korpu` : `${name} nije na stanju`}
          >
            <ShoppingCart size={18} strokeWidth={2} />
          </button>
        </div>
      </div>
    </article>
  );
}

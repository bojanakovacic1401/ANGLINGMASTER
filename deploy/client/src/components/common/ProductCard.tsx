import { ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { formatPrice } from "@/utils/formatPrice";

type ProductCardProps = {
  name: string;
  meta: string;
  price: number;
  href: string;
};

export function ProductCard({ name, meta, price, href }: ProductCardProps) {
  return (
    <article className="group overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark">
      <Link to={href} className="block" aria-label={`Otvori proizvod ${name}`}>
        <div className="product-image-placeholder relative aspect-[1.07/1] border-b border-[var(--border)]">
          <div className="absolute inset-5 rounded-2xl border border-dashed border-[var(--border-strong)]" />
          <div className="absolute inset-0 grid place-items-center">
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface-alpha)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)] backdrop-blur-sm">
              Slika proizvoda
            </span>
          </div>
        </div>
      </Link>

      <div className="p-4 sm:p-5">
        <Link to={href} className="block">
          <h3 className="min-h-[48px] text-sm font-bold leading-6 text-[var(--text)] transition group-hover:text-brand-500 sm:text-[15px]">
            {name}
          </h3>
        </Link>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{meta}</p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-lg font-extrabold text-brand-500">{formatPrice(price)}</span>
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            aria-label={`Dodaj ${name} u korpu`}
          >
            <ShoppingCart size={18} strokeWidth={2} />
          </button>
        </div>
      </div>
    </article>
  );
}

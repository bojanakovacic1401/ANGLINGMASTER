import { Heart, LoaderCircle } from "lucide-react";
import { useWishlistStore } from "./wishlist.store";

export function WishlistButton({ productId, name, className = "" }: { productId: number; name: string; className?: string }) {
  const selected = useWishlistStore(state => state.productIds.includes(productId));
  const disabled = useWishlistStore(state => state.busy || state.status !== "ready");
  const pending = useWishlistStore(state => state.busy || state.status === "loading");
  const toggle = useWishlistStore(state => state.toggle);
  const label = `${selected ? "Ukloni iz favorita" : "Dodaj u favorite"}: ${name}`;
  return (
    <button type="button" onClick={() => void toggle(productId)} disabled={disabled} aria-label={label} title={label} aria-pressed={selected}
      className={`wishlist-button grid h-10 w-10 flex-none place-items-center rounded-full border shadow-sm backdrop-blur-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 ${selected ? "border-brand-500 bg-[var(--surface)] text-brand-500" : "border-[var(--border)] bg-[var(--surface-alpha)] text-[var(--text-muted)] hover:border-brand-500 hover:text-brand-500"} ${className}`}>
      {pending ? <LoaderCircle size={19} className="animate-spin" aria-hidden="true" /> : <Heart size={19} fill={selected ? "currentColor" : "none"} aria-hidden="true" />}
    </button>
  );
}

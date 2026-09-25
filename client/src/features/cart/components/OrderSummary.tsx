import { LockKeyhole } from "lucide-react";
import { formatPrice } from "@/utils/formatPrice";

type Props = {
  subtotal: number;
  shipping: number;
  onContinue: () => void;
  actionLabel: string;
  loading?: boolean;
  disabled?: boolean;
  shippingUnavailable?: boolean;
};

export function OrderSummary({ subtotal, shipping, onContinue, actionLabel, loading = false, disabled = false, shippingUnavailable = false }: Props) {
  const total = subtotal + shipping;
  return (
    <section className="checkout-panel p-5 sm:p-6">
      <h2 className="font-brand text-2xl text-[var(--text)]">Pregled porudžbine</h2>
      <div className="my-4 h-px bg-[var(--border)]" />
      <dl className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-4"><dt className="text-[var(--text-muted)]">Ukupno proizvodi</dt><dd className="font-bold text-[var(--text)]">{formatPrice(subtotal)}</dd></div>
        <div className="flex items-center justify-between gap-4"><dt className="text-[var(--text-muted)]">Dostava</dt><dd className="font-bold text-[var(--text)]">{shippingUnavailable ? "Nije dostupno" : shipping === 0 ? "Besplatno" : formatPrice(shipping)}</dd></div>
      </dl>
      <div className="my-5 h-px bg-[var(--border)]" />
      <div className="flex items-end justify-between gap-4"><span className="text-base font-black text-[var(--text)]">Ukupno za plaćanje</span><span className="text-2xl font-black text-brand-500 sm:text-3xl">{formatPrice(total)}</span></div>
      <button type="button" onClick={onContinue} disabled={disabled || loading || shippingUnavailable} className="mt-5 inline-flex h-[52px] w-full items-center justify-center rounded-xl bg-brand-500 px-5 text-sm font-black text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50">
        {loading ? "Obrada..." : actionLabel} {!loading ? <span className="ml-2 text-xl">→</span> : null}
      </button>
      <p className="mt-4 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]"><LockKeyhole size={14} className="text-brand-500" /> Sigurna i zaštićena kupovina</p>
    </section>
  );
}

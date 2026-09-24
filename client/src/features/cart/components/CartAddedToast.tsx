import { AlertCircle, CheckCircle2, ShoppingBag, X } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useCartStore } from "../cart.store";

export function CartAddedToast() {
  const notification = useCartStore((state) => state.addedNotification);
  const dismiss = useCartStore((state) => state.dismissAddedNotification);

  useEffect(() => {
    if (!notification) return;
    const timeout = window.setTimeout(dismiss, notification.error ? 7000 : 2600);
    return () => window.clearTimeout(timeout);
  }, [dismiss, notification]);

  if (!notification) return null;

  return (
    <div
      className="fixed right-4 top-[92px] z-[120] w-[min(92vw,380px)] rounded-2xl border border-emerald-500/25 bg-[var(--surface)] p-4 shadow-2xl backdrop-blur sm:right-6 sm:top-[104px]"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span className={`grid h-10 w-10 flex-none place-items-center rounded-xl ${notification.error ? "bg-orange-500/10 text-orange-500" : "bg-emerald-500/10 text-emerald-500"}`}>
          {notification.error ? <AlertCircle size={21} /> : <CheckCircle2 size={21} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-black text-[var(--text)]">{notification.error ? "Korpa nije izmenjena" : "Dodato u korpu"}</p>
          <p className="mt-1 text-sm leading-5 text-[var(--text-muted)]">
            {notification.error ?? (notification.quantity > 1 ? `${notification.quantity} proizvoda je dodato u korpu.` : "Proizvod je dodat u korpu.")}
          </p>
          <Link
            to="/korpa"
            onClick={dismiss}
            className="mt-3 inline-flex items-center gap-2 text-sm font-black text-brand-500 hover:text-brand-600"
          >
            <ShoppingBag size={16} /> Pogledaj korpu
          </Link>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="grid h-8 w-8 flex-none place-items-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
          aria-label="Zatvori obaveštenje"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

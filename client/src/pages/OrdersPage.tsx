import { PackageSearch } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { useAuthStore } from "@/features/auth/auth.store";
import { checkoutErrorMessage, getMyOrders, type OrderRecord } from "@/features/cart/order.service";
import { withSessionScope } from "@/services/api";
import { formatPrice } from "@/utils/formatPrice";

import { WholesaleOrderDetails } from "@/features/wholesale/WholesaleOrderDetails";

const statusLabels: Record<string, string> = {
  pending: "Na čekanju",
  confirmed: "Potvrđena",
  processing: "U obradi",
  shipped: "Poslata",
  delivered: "Isporučena",
  cancelled: "Otkazana",
};

const paymentLabels: Record<string, string> = {
  unpaid: "Neplaćeno",
  pending: "Plaćanje u toku",
  paid: "Plaćeno",
  failed: "Plaćanje nije uspelo",
  refunded: "Refundirano",
  partially_refunded: "Delimično refundirano",
};

export function OrdersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const createdReference = searchParams.get("created")?.trim() ?? "";
  const focusedOrderReference = searchParams.get("order")?.trim() || createdReference;

  useEffect(() => {
    const accountId = user?.id;
    if (!accountId) {
      setOrders([]);
      setError(null);
      setLoading(true);
      navigate("/prijava", { replace: true, state: { from: "/nalog/porudzbine" } });
      return;
    }

    const controller = new AbortController();
    let active = true;

    // Never leave the previous account's orders on screen while the new
    // account is being checked/fetched. The request itself is also bound to
    // the expected authenticated account under the cross-tab auth lock.
    setOrders([]);
    setError(null);
    setLoading(true);

    void withSessionScope(accountId, (client) => getMyOrders(1, 30, controller.signal, client))
      .then((result) => {
        if (!active || controller.signal.aborted || useAuthStore.getState().user?.id !== accountId) return;
        if ((result.accountId !== undefined && result.accountId !== accountId) || result.orders.some((order) => order.userId !== accountId)) {
          throw new Error("Nalog je promenjen u drugom tabu. Osveži stranicu i pokušaj ponovo.");
        }
        setOrders(result.orders);
      })
      .catch((reason) => {
        if (!active || controller.signal.aborted || useAuthStore.getState().user?.id !== accountId) return;
        setError(checkoutErrorMessage(reason));
      })
      .finally(() => {
        if (active && !controller.signal.aborted && useAuthStore.getState().user?.id === accountId) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [navigate, user?.id]);

  return (
    <>
      <PageHero title="Moje porudžbine" description="Porudžbine i statusi se učitavaju direktno iz baze." />
      <Container className="py-10 sm:py-12 lg:py-14">
        {createdReference ? <div className="mb-6 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 text-sm font-semibold text-emerald-600 dark:text-emerald-400">Porudžbina je uspešno kreirana.</div> : null}
        {loading ? <div className="grid min-h-[320px] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div> : error ? <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-5 text-sm font-semibold text-rose-500">{error}</div> : orders.length ? (
          <div className="space-y-4">
            {orders.map((order) => (
              <article key={order.id} className={`rounded-[6px] border bg-[var(--surface)] p-5 shadow-soft transition dark:shadow-soft-dark sm:p-6 ${focusedOrderReference === order.orderNumber ? "border-brand-500 ring-2 ring-brand-500/15" : "border-[var(--border)]"}`}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Porudžbina</p><h2 className="mt-1 break-all text-lg font-black text-[var(--text)]">{order.orderNumber}</h2><p className="mt-1 text-xs text-[var(--text-muted)]">{order.createdAt ? new Date(order.createdAt).toLocaleString("sr-RS") : ""}</p></div>
                  <div className="sm:text-right"><p className="text-2xl font-black text-brand-500">{formatPrice(Number(order.totalAmount))}</p><p className="mt-1 text-xs text-[var(--text-muted)]">{order.paymentMethod === "cash" ? "Pouzećem" : "Plaćanje"} · {order.shippingMethod === "delivery" ? "Dostava" : "Preuzimanje"}</p></div>
                </div>
                <WholesaleOrderDetails value={order.wholesale} />
                <div className="mt-5 grid gap-3 sm:grid-cols-3"><Info label="Status" value={statusLabels[order.status] ?? order.status} /><Info label="Plaćanje" value={paymentLabels[order.paymentStatus] ?? order.paymentStatus} /><Info label="Dostava" value={Number(order.shippingCost) === 0 ? "Besplatno" : formatPrice(Number(order.shippingCost))} /></div>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid min-h-[360px] place-items-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><div><PackageSearch size={42} className="mx-auto text-brand-500" /><h2 className="font-brand mt-4 text-3xl text-[var(--text)]">Još nema porudžbina</h2><p className="mt-2 text-sm text-[var(--text-muted)]">Kada završiš prvu kupovinu, pojaviće se ovde.</p><Link to="/proizvodi" className="mt-6 inline-flex h-11 items-center rounded-xl bg-brand-500 px-5 text-sm font-bold text-white">Pogledaj proizvode</Link></div></div>
        )}
      </Container>
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3"><p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">{label}</p><p className="mt-1 text-sm font-bold text-[var(--text)]">{value}</p></div>; }

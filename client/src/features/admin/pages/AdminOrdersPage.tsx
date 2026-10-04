import { ChevronRight, ClipboardList, ExternalLink, PackageCheck, RefreshCw, RotateCcw, Search, ShieldCheck, ShoppingBag, Truck, WalletCards, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ButtonHTMLAttributes, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  adminErrorMessage,
  cancelAdminOrder,
  confirmAdminCod,
  confirmAdminManualRefund,
  createAdminCashRefund,
  createAdminShipment,
  getAdminOrderDetail,
  getAdminOrderRefunds,
  getAdminOrders,
  getAdminOrderShipments,
  markAdminCashPaid,
  updateAdminShipmentStatus,
  type AdminOrder,
  type AdminOrderDetail,
  type AdminRefund,
  type AdminShipmentDetail,
  type AdminStepUp,
} from "@/features/admin/admin.service";
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminPanelHeader, AdminStatus, MetricCard } from "@/features/admin/components/AdminUi";

import { WholesaleOrderDetails } from "@/features/wholesale/WholesaleOrderDetails";

const POLL_MS = 15_000;

type FinancialAction = "cancel" | "refund-create" | "refund-confirm";
type ShipmentStatus = "in_transit" | "out_for_delivery" | "delivered" | "exception" | "returned" | "cancelled";

export function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const selectedId = Number(searchParams.get("order") ?? 0) || null;

  const loadOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const response = await getAdminOrders({ page: 1, pageSize: 100 });
      setOrders(response.orders);
      setError("");
    } catch (loadError) {
      if (!silent) setError(adminErrorMessage(loadError));
    } finally {
      if (!silent) setLoading(false);
      else setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadOrders(true);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadOrders]);

  const stats = useMemo(() => ({
    total: orders.length,
    processing: orders.filter((order) => order.status === "processing").length,
    delivered: orders.filter((order) => order.status === "delivered").length,
    unpaid: orders.filter((order) => ["unpaid", "pending"].includes(order.paymentStatus)).length,
  }), [orders]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (!query) return true;
      return [order.orderNumber, order.customerName, order.customerEmail, order.customerPhone]
        .some((value) => value?.toLowerCase().includes(query));
    });
  }, [orders, search, statusFilter]);

  function openOrder(id: number) {
    const next = new URLSearchParams(searchParams);
    next.set("order", String(id));
    setSearchParams(next);
  }

  function closeOrder() {
    const next = new URLSearchParams(searchParams);
    next.delete("order");
    setSearchParams(next, { replace: true });
  }

  return (
    <>
      <AdminPageHeader
        eyebrow="ORDER OPERATIONS"
        title="Porudžbine"
        description="Operativni centar za obradu, dostavu, naplatu i povraćaje. Lista se automatski osvežava na 15 sekundi."
        actions={(
          <button
            type="button"
            onClick={() => void loadOrders(true)}
            disabled={refreshing}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-3)] px-4 text-xs font-black text-[var(--admin-soft)] transition hover:border-brand-500/40 hover:text-brand-400 disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Live osvežavanje
          </button>
        )}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Prikazane porudžbine" value={stats.total} note="Do 100 najnovijih" icon={ClipboardList} />
        <MetricCard label="U obradi" value={stats.processing} note="Čekaju slanje / završetak" icon={ShoppingBag} accent={stats.processing > 0 ? "brand" : "neutral"} />
        <MetricCard label="Isporučeno" value={stats.delivered} note="Uspešno završene" icon={PackageCheck} accent="positive" />
        <MetricCard label="Čeka naplatu" value={stats.unpaid} note="COD evidencija" icon={WalletCards} accent={stats.unpaid > 0 ? "warning" : "neutral"} />
      </div>

      <AdminPanel className="mb-5 overflow-hidden">
        <AdminPanelHeader title="Pretraga i filter" description="Pronađi porudžbinu po referenci, kupcu, emailu ili telefonu." />
        <div className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_220px]">
          <label className="flex h-10 items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 transition focus-within:border-brand-500/50"><Search size={15} className="text-[var(--admin-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Referenca, kupac, email, telefon..." className="min-w-0 flex-1 bg-transparent text-sm text-[var(--admin-text)] outline-none placeholder:text-[var(--admin-faint)]" /></label>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs font-bold text-[var(--admin-text)] outline-none focus:border-brand-500/50">
            <option value="all">Svi statusi</option>
            <option value="processing">U obradi</option>
            <option value="delivered">Isporučeno</option>
            <option value="cancelled">Otkazano</option>
            <option value="pending">Na čekanju</option>
          </select>
        </div>
      </AdminPanel>

      {error ? <AdminError message={error} /> : null}
      {loading ? <AdminLoading /> : null}

      {!loading && !error ? (
        <AdminPanel className="overflow-hidden">
          <AdminPanelHeader title={`Porudžbine · ${filteredOrders.length}`} description={search || statusFilter !== "all" ? "Prikaz je filtriran." : "Najnovije porudžbine iz baze."} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[9px] font-black uppercase tracking-[0.14em] text-[var(--admin-muted)]">
                <tr>
                  <th className="px-5 py-3.5">Referenca</th>
                  <th className="px-4 py-3.5">Kupac</th>
                  <th className="px-4 py-3.5">Iznos</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Plaćanje</th>
                  <th className="px-4 py-3.5">Kreirana</th>
                  <th className="px-5 py-3.5 text-right">Detalji</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="transition hover:bg-[var(--admin-subtle)]">
                    <td className="px-5 py-4"><p className="font-mono text-[11px] font-bold text-[var(--admin-text)]">{shortOrderRef(order.orderNumber)}</p></td>
                    <td className="px-4 py-4"><p className="font-black text-[var(--admin-text)]">{order.customerName}{order.wholesale ? " · B2B" : ""}</p><p className="mt-1 text-[11px] text-[var(--admin-muted)]">{order.customerPhone}</p></td>
                    <td className="px-4 py-4 font-black text-[var(--admin-text)]">{money(order.totalAmount, order.currency)}</td>
                    <td className="px-4 py-4"><AdminStatus value={order.status} /></td>
                    <td className="px-4 py-4"><AdminStatus value={order.paymentStatus} /></td>
                    <td className="px-4 py-4 text-xs text-[var(--admin-muted)]">{formatDate(order.createdAt)}</td>
                    <td className="px-5 py-4 text-right"><button type="button" onClick={() => openOrder(order.id)} className="inline-flex h-8 items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-[10px] font-black uppercase tracking-[0.08em] text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-400">Otvori <ChevronRight size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredOrders.length === 0 ? <p className="p-10 text-center text-sm font-bold text-[var(--admin-muted)]">Nema porudžbina za izabrani filter.</p> : null}
        </AdminPanel>
      ) : null}

      {selectedId ? (
        <OrderDrawer
          orderId={selectedId}
          onClose={closeOrder}
          onChanged={async () => {
            await loadOrders(true);
          }}
        />
      ) : null}
    </>
  );
}

function shortOrderRef(value: string) {
  if (value.length <= 18) return value;
  return `${value.slice(0, 8)}…${value.slice(-5)}`;
}

function OrderDrawer({ orderId, onClose, onChanged }: { orderId: number; onClose: () => void; onChanged: () => Promise<void> }) {
  const [detail, setDetail] = useState<AdminOrderDetail | null>(null);
  const [shipments, setShipments] = useState<AdminShipmentDetail[]>([]);
  const [refunds, setRefunds] = useState<AdminRefund[]>([]);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundQuantities, setRefundQuantities] = useState<Record<number, number>>({});
  const [refundShipping, setRefundShipping] = useState(false);
  const [refundBuyerId, setRefundBuyerId] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundToConfirm, setRefundToConfirm] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [financialAction, setFinancialAction] = useState<FinancialAction | null>(null);
  const [confirmOrderOpen, setConfirmOrderOpen] = useState(false);
  const [cashPaidConfirmOpen, setCashPaidConfirmOpen] = useState(false);
  const carrier = "Pošta Srbije";
  const [trackingNumber, setTrackingNumber] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [order, tracking, orderRefunds] = await Promise.all([
        getAdminOrderDetail(orderId),
        getAdminOrderShipments(orderId),
        getAdminOrderRefunds(orderId),
      ]);
      setDetail(order);
      setShipments(tracking);
      setRefunds(orderRefunds);
      setError("");
    } catch (loadError) {
      setError(adminErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const currentShipment = shipments.find((item) => item.shipment.isCurrent) ?? null;
  const order = detail?.order ?? null;

  async function runAction(action: () => Promise<void>, message: string) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await action();
      setSuccess(message);
      await Promise.all([reload(), onChanged()]);
    } catch (actionError) {
      setError(adminErrorMessage(actionError));
    } finally {
      setBusy(false);
    }
  }

  async function confirmOrder() {
    setConfirmOrderOpen(false);
    await runAction(() => confirmAdminCod(orderId), "Porudžbina je potvrđena i prebačena u obradu.");
  }

  async function confirmCashPaid() {
    setCashPaidConfirmOpen(false);
    await runAction(() => markAdminCashPaid(orderId), "Plaćanje pouzećem je evidentirano.");
  }

  async function submitFinancial(stepUp: AdminStepUp) {
    if (!financialAction) return;
    const action = financialAction;
    setFinancialAction(null);

    if (action === "cancel") {
      await runAction(() => cancelAdminOrder(orderId, stepUp), "Porudžbina je otkazana.");
      return;
    }

    if (action === "refund-create") {
      if (!detail) return;
      const items = detail.items
        .map((item) => ({ orderItemId: item.id, quantity: Math.max(0, Math.trunc(refundQuantities[item.id] ?? 0)) }))
        .filter((item) => item.quantity > 0);

      await runAction(
        () => createAdminCashRefund(
          orderId,
          {
            items,
            refundShipping,
            reason: refundReason.trim() || null,
            buyerId: refundBuyerId.trim(),
          },
          stepUp,
        ).then(() => undefined),
        "Refund je pripremljen. Nakon stvarnog vraćanja novca potvrdi ga u listi ispod.",
      );
      setRefundOpen(false);
      setRefundQuantities({});
      setRefundShipping(false);
      setRefundBuyerId("");
      setRefundReason("");
      return;
    }

    if (action === "refund-confirm" && refundToConfirm) {
      const refundId = refundToConfirm;
      setRefundToConfirm(null);
      await runAction(
        () => confirmAdminManualRefund(refundId, stepUp).then(() => undefined),
        "Povraćaj novca je evidentiran i fiskalna refundacija je poslata u obradu.",
      );
    }
  }

  function prepareRefund() {
    if (!detail) return;
    const hasItems = detail.items.some((item) => (refundQuantities[item.id] ?? 0) > 0);
    if (!hasItems && !refundShipping) {
      setError("Izaberi bar jednu stavku ili povraćaj poštarine.");
      return;
    }
    if (!/^\d{2}:[^:\s\r\n]{1,17}$/.test(refundBuyerId.trim())) {
      setError("ID kupca unesi u TaxCore formatu, npr. 20:123456789.");
      return;
    }
    setError("");
    setFinancialAction("refund-create");
  }

  async function submitShipment(event: FormEvent) {
    event.preventDefault();
    if (!trackingNumber.trim()) {
      setError("Unesi broj za praćenje pre kreiranja pošiljke.");
      return;
    }
    await runAction(
      () => createAdminShipment(orderId, {
        carrier: carrier.trim(),
        trackingNumber: trackingNumber.trim(),
        trackingUrl: "https://www.posta.rs/lat/alati/pracenje-posiljke.aspx",
      }).then(() => undefined),
      "Pošiljka je sačuvana, označena kao poslata i tracking je poslat kupcu.",
    );
    setTrackingNumber("");
  }

  async function setShipmentStatus(status: ShipmentStatus, message: string) {
    if (!currentShipment) return;
    await runAction(() => updateAdminShipmentStatus(currentShipment.shipment.id, status).then(() => undefined), message);
  }

  return (
    <div className="fixed inset-0 z-[110] flex justify-end">
      <button type="button" className="absolute inset-0 bg-black/70" onClick={onClose} aria-label="Zatvori detalje porudžbine" />
      <aside className="relative h-full w-full max-w-[720px] overflow-y-auto border-l border-[var(--admin-border)] bg-[var(--admin-surface-2)] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-5 py-4 backdrop-blur-xl sm:px-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-brand-500">Porudžbina</p>
            <h2 className="mt-1 text-xl font-black text-[var(--admin-text)]">{order?.orderNumber ?? `#${orderId}`}</h2>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--admin-border)] text-[var(--admin-muted)] hover:text-[var(--admin-text)]" aria-label="Zatvori">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-7">
          {error ? <AdminError message={error} /> : null}
          {success ? <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-700 dark:text-emerald-300">{success}</div> : null}
          {loading ? <AdminLoading /> : null}

          {!loading && detail && order ? (
            <>
              <AdminPanel className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[var(--admin-faint)]">Kreirana {order.createdAt ? formatDate(order.createdAt) : "—"}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <AdminStatus value={order.status} />
                      <AdminStatus value={order.paymentStatus} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[var(--admin-faint)]">Ukupno</p>
                    <p className="mt-1 text-2xl font-black text-brand-400">{money(order.totalAmount, order.currency)}</p>
                  </div>
                </div>
              </AdminPanel>

              <WholesaleOrderDetails value={order.wholesale} />
              <div className="grid gap-5 md:grid-cols-2">
                <AdminPanel className="p-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-[var(--admin-faint)]">Kupac</h3>
                  <p className="mt-4 font-black text-[var(--admin-text)]">{order.customerName}</p>
                  <a className="mt-2 block text-sm text-brand-400 hover:text-brand-300" href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a>
                  <a className="mt-1 block text-sm text-[var(--admin-muted)] hover:text-[var(--admin-text)]" href={`tel:${order.customerPhone}`}>{order.customerPhone}</a>
                </AdminPanel>
                <AdminPanel className="p-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-[var(--admin-faint)]">Dostava</h3>
                  <p className="mt-4 text-sm font-bold text-[var(--admin-text)]">{order.addressLine ?? "—"}</p>
                  <p className="mt-1 text-sm text-[var(--admin-muted)]">{[order.postalCode, order.city].filter(Boolean).join(" ") || "—"}</p>
                  <p className="mt-3 text-xs text-[var(--admin-faint)]">{order.shippingMethod === "delivery" ? "Kurirska dostava" : "Lično preuzimanje"}</p>
                </AdminPanel>
              </div>

              <AdminPanel className="overflow-hidden">
                <div className="border-b border-[var(--admin-border)] px-5 py-4">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-[var(--admin-faint)]">Stavke porudžbine</h3>
                </div>
                <div className="divide-y divide-[var(--admin-border)]">
                  {detail.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <div>
                        <p className="font-bold text-[var(--admin-text)]">{item.quantity} × {item.productName}</p>
                        <p className="mt-1 text-xs text-[var(--admin-faint)]">{item.sku}</p>
                      </div>
                      <p className="font-black text-[var(--admin-soft)]">{money((Number(item.unitPrice) * item.quantity).toFixed(2), order.currency)}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 border-t border-[var(--admin-border)] bg-[var(--admin-subtle)] px-5 py-4 text-sm">
                  <SummaryRow label="Proizvodi" value={money(order.subtotal, order.currency)} />
                  <SummaryRow label="Poštarina" value={money(order.shippingCost, order.currency)} />
                  <SummaryRow label="Ukupno" value={money(order.totalAmount, order.currency)} strong />
                </div>
              </AdminPanel>

              <WorkflowActions
                order={order}
                shipment={currentShipment}
                busy={busy}
                onConfirm={() => setConfirmOrderOpen(true)}
                onPaid={() => setCashPaidConfirmOpen(true)}
                onFinancial={setFinancialAction}
                onShipmentStatus={(status, message) => void setShipmentStatus(status, message)}
              />

              {order.paymentMethod === "cash" && ["paid", "partially_refunded", "refunded"].includes(order.paymentStatus) ? (
                <RefundPanel
                  order={order}
                  items={detail.items}
                  refunds={refunds}
                  busy={busy}
                  open={refundOpen}
                  quantities={refundQuantities}
                  refundShipping={refundShipping}
                  buyerId={refundBuyerId}
                  reason={refundReason}
                  onToggleOpen={() => setRefundOpen((value) => !value)}
                  onQuantity={(itemId, quantity) => setRefundQuantities((current) => ({ ...current, [itemId]: quantity }))}
                  onRefundShipping={setRefundShipping}
                  onBuyerId={setRefundBuyerId}
                  onReason={setRefundReason}
                  onPrepare={prepareRefund}
                  onConfirm={(refundId) => {
                    setRefundToConfirm(refundId);
                    setFinancialAction("refund-confirm");
                  }}
                />
              ) : null}

              {order.shippingMethod === "delivery" && ["confirmed", "processing"].includes(order.status) && !currentShipment ? (
                <AdminPanel className="p-5">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 text-brand-400"><Truck size={19} /></span>
                    <div>
                      <h3 className="font-black text-[var(--admin-text)]">Dodaj broj za praćenje</h3>
                      <p className="text-xs text-[var(--admin-faint)]">Kada u Pošti Srbije napraviš pošiljku i dobiješ prijemni broj, unesi ga ovde. Čuvanjem se pošiljka odmah označava kao poslata i kupac dobija tracking email.</p>
                    </div>
                  </div>
                  <form onSubmit={submitShipment} className="mt-5 grid gap-4">
                    <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] px-4 py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[var(--admin-faint)]">Kurirska služba</p>
                      <p className="mt-1 text-sm font-black text-[var(--admin-text)]">Pošta Srbije</p>
                    </div>
                    <Field label="Broj za praćenje / prijemni broj" value={trackingNumber} onChange={setTrackingNumber} required />
                    <p className="-mt-2 text-xs leading-5 text-[var(--admin-faint)]">To je broj sa potvrde/etikete Pošte koji identifikuje paket. Tracking link ka zvaničnoj stranici Pošte dodaje se automatski; URL ne unosiš ručno.</p>
                    <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-500 px-5 text-sm font-black text-black transition hover:bg-brand-600 disabled:opacity-50">
                      <PackageCheck size={17} /> Sačuvaj pošiljku
                    </button>
                  </form>
                </AdminPanel>
              ) : null}

              {shipments.length > 0 ? (
                <AdminPanel className="p-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-[var(--admin-faint)]">Istorija dostave</h3>
                  <div className="mt-4 space-y-4">
                    {shipments.map(({ shipment, events }) => (
                      <div key={shipment.id} className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-black text-[var(--admin-text)]">{shipment.carrier} · {shipment.trackingNumber}</p>
                            <p className="mt-1 text-xs text-[var(--admin-faint)]">Pošiljka #{shipment.id}</p>
                          </div>
                          <AdminStatus value={shipment.status} />
                        </div>
                        {shipment.trackingUrl ? (
                          <a href={shipment.trackingUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-400 hover:text-brand-300">
                            Otvori tracking <ExternalLink size={12} />
                          </a>
                        ) : null}
                        <div className="mt-4 space-y-2 border-t border-[var(--admin-border)] pt-3">
                          {events.slice().reverse().map((event) => (
                            <div key={event.id} className="flex items-start justify-between gap-3 text-xs">
                              <span className="text-[var(--admin-muted)]">{event.status}{event.location ? ` · ${event.location}` : ""}</span>
                              <span className="whitespace-nowrap text-[var(--admin-faint)]">{event.occurredAt ? formatDate(event.occurredAt) : "—"}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </AdminPanel>
              ) : null}
            </>
          ) : null}
        </div>
      </aside>

      {confirmOrderOpen ? (
        <ConfirmDialog
          busy={busy}
          title="Potvrdi porudžbinu"
          description="Jeste li sigurni da želite da potvrdite ovu porudžbinu? Porudžbina će odmah preći u obradu, a rezervisani lager će biti definitivno potvrđen."
          confirmLabel="Da, potvrdi"
          onClose={() => setConfirmOrderOpen(false)}
          onConfirm={() => void confirmOrder()}
        />
      ) : null}

      {cashPaidConfirmOpen ? (
        <ConfirmDialog
          busy={busy}
          title="Evidentiraj naplatu"
          description="Jeste li sigurni?"
          confirmLabel="Da"
          onClose={() => setCashPaidConfirmOpen(false)}
          onConfirm={() => void confirmCashPaid()}
        />
      ) : null}

      {financialAction ? (
        <StepUpDialog
          action={financialAction}
          busy={busy}
          onClose={() => setFinancialAction(null)}
          onSubmit={(stepUp) => void submitFinancial(stepUp)}
        />
      ) : null}
    </div>
  );
}

function WorkflowActions({
  order,
  shipment,
  busy,
  onConfirm,
  onPaid,
  onFinancial,
  onShipmentStatus,
}: {
  order: AdminOrderDetail["order"];
  shipment: AdminShipmentDetail | null;
  busy: boolean;
  onConfirm: () => void;
  onPaid: () => void;
  onFinancial: (action: FinancialAction) => void;
  onShipmentStatus: (status: ShipmentStatus, message: string) => void;
}) {
  const shipmentStatus = shipment?.shipment.status;
  const canCancelOrder = ["pending", "confirmed", "processing"].includes(order.status) && !shipment;

  return (
    <AdminPanel className="p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--admin-subtle)] text-[var(--admin-muted)]"><ShieldCheck size={19} /></span>
        <div>
          <h3 className="font-black text-[var(--admin-text)]">Workflow</h3>
          <p className="text-xs text-[var(--admin-faint)]">Bez Pošta API-ja ovde ručno beležiš samo konačan ishod isporuke.</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {order.status === "pending" && order.paymentMethod === "cash" ? (
          <ActionButton disabled={busy} onClick={onConfirm} primary>Potvrdi porudžbinu</ActionButton>
        ) : null}
        {canCancelOrder ? (
          <ActionButton disabled={busy} onClick={() => onFinancial("cancel")} danger>Otkaži porudžbinu</ActionButton>
        ) : null}

        {shipmentStatus === "label_created" ? (
          <ActionButton disabled={busy} onClick={() => onShipmentStatus("in_transit", "Pošiljka je označena kao poslata.")}>Označi kao poslato</ActionButton>
        ) : null}
        {["in_transit", "out_for_delivery"].includes(shipmentStatus ?? "") ? (
          <>
            <ActionButton disabled={busy} onClick={() => onShipmentStatus("delivered", "Pošiljka je označena kao isporučena.")} primary>Isporučeno</ActionButton>
            <ActionButton disabled={busy} onClick={() => onShipmentStatus("exception", "Evidentiran je problem u dostavi.")}>Problem</ActionButton>
            <ActionButton disabled={busy} onClick={() => onShipmentStatus("returned", "Pošiljka je označena kao vraćena.")}>Vraćeno</ActionButton>
          </>
        ) : null}
        {shipmentStatus === "exception" ? (
          <>
            <ActionButton disabled={busy} onClick={() => onShipmentStatus("delivered", "Pošiljka je označena kao isporučena.")} primary>Isporučeno</ActionButton>
            <ActionButton disabled={busy} onClick={() => onShipmentStatus("returned", "Pošiljka je označena kao vraćena.")}>Vraćeno</ActionButton>
          </>
        ) : null}
        {shipmentStatus === "label_created" ? (
          <ActionButton disabled={busy} onClick={() => onShipmentStatus("cancelled", "Pošiljka je otkazana.")} danger>Otkaži pošiljku</ActionButton>
        ) : null}

        {order.paymentMethod === "cash" && ["unpaid", "pending"].includes(order.paymentStatus) && order.status === "delivered" ? (
          <ActionButton disabled={busy} onClick={onPaid} primary>Evidentiraj pouzeće kao plaćeno</ActionButton>
        ) : null}
      </div>
    </AdminPanel>
  );
}

function RefundPanel({
  order,
  items,
  refunds,
  busy,
  open,
  quantities,
  refundShipping,
  buyerId,
  reason,
  onToggleOpen,
  onQuantity,
  onRefundShipping,
  onBuyerId,
  onReason,
  onPrepare,
  onConfirm,
}: {
  order: AdminOrderDetail["order"];
  items: AdminOrderDetail["items"];
  refunds: AdminRefund[];
  busy: boolean;
  open: boolean;
  quantities: Record<number, number>;
  refundShipping: boolean;
  buyerId: string;
  reason: string;
  onToggleOpen: () => void;
  onQuantity: (itemId: number, quantity: number) => void;
  onRefundShipping: (value: boolean) => void;
  onBuyerId: (value: string) => void;
  onReason: (value: string) => void;
  onPrepare: () => void;
  onConfirm: (refundId: number) => void;
}) {
  const activeRefunds = refunds.filter((refund) => refund.status === "pending" || refund.status === "succeeded");
  const refundedByItem = new Map<number, number>();
  activeRefunds.forEach((refund) => refund.items.forEach((item) => {
    refundedByItem.set(item.orderItemId, (refundedByItem.get(item.orderItemId) ?? 0) + item.quantity);
  }));
  const shippingReserved = activeRefunds.some((refund) => Number(refund.shippingAmount) > 0);
  const canCreate = order.paymentStatus !== "refunded";

  return (
    <AdminPanel className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-400/10 text-amber-300"><RotateCcw size={18} /></span>
          <div>
            <h3 className="font-black text-[var(--admin-text)]">Povraćaj / refundacija</h3>
            <p className="text-xs text-[var(--admin-faint)]">Za naplaćeno pouzeće. Delimični i puni povraćaj koriste isti kontrolisani workflow.</p>
          </div>
        </div>
        {canCreate ? (
          <ActionButton type="button" disabled={busy} onClick={onToggleOpen}>{open ? "Zatvori" : "Novi povraćaj"}</ActionButton>
        ) : null}
      </div>

      <div className="mt-4 rounded-xl border border-amber-400/15 bg-amber-400/[0.06] px-4 py-3 text-xs leading-5 text-amber-100/75">
        Za COD povraćaj ovaj workflow koristi <strong>prenos na račun</strong>. Unesi ID kupca u TaxCore formatu (npr. <strong>20:broj_lične_karte</strong>) i potvrdi tek nakon stvarne uplate kupcu. Ako novac vraćaš gotovinom lično, nemoj koristiti ovaj tok jer tada postoji i poseban postupak Kopije Refundacije sa potpisom kupca.
      </div>

      {open && canCreate ? (
        <form onSubmit={(event) => { event.preventDefault(); onPrepare(); }} className="mt-5 space-y-4 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] p-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-[var(--admin-faint)]">Stavke za povraćaj</p>
            <div className="mt-3 space-y-3">
              {items.map((item) => {
                const alreadyRefunded = refundedByItem.get(item.id) ?? 0;
                const remaining = Math.max(0, item.quantity - alreadyRefunded);
                return (
                  <div key={item.id} className="grid items-center gap-3 rounded-xl border border-[var(--admin-border)] p-3 sm:grid-cols-[1fr_110px]">
                    <div>
                      <p className="text-sm font-bold text-[var(--admin-text)]">{item.productName}</p>
                      <p className="mt-1 text-xs text-[var(--admin-faint)]">Preostalo za refund: {remaining} · {item.sku}</p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={remaining}
                      step={1}
                      value={quantities[item.id] ?? 0}
                      disabled={remaining === 0 || busy}
                      onChange={(event) => onQuantity(item.id, Math.min(remaining, Math.max(0, Number(event.target.value || 0))))}
                      className="h-10 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] outline-none focus:border-brand-500 disabled:opacity-40"
                      aria-label={`Količina za refund: ${item.productName}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {Number(order.shippingCost) > 0 ? (
            <label className="flex items-start gap-3 rounded-xl border border-[var(--admin-border)] p-3 text-sm text-[var(--admin-muted)]">
              <input
                type="checkbox"
                checked={refundShipping}
                disabled={shippingReserved || busy}
                onChange={(event) => onRefundShipping(event.target.checked)}
                className="mt-1"
              />
              <span>Vrati i poštarinu ({money(order.shippingCost, order.currency)}){shippingReserved ? " — već uključena u postojeći refund" : ""}</span>
            </label>
          ) : null}

          <Field label="ID kupca za fiskalnu refundaciju" value={buyerId} onChange={onBuyerId} required autoComplete="off" />
          <label className="block">
            <span className="mb-2 block text-xs font-black uppercase tracking-[0.12em] text-[var(--admin-faint)]">Razlog (opciono)</span>
            <textarea
              value={reason}
              onChange={(event) => onReason(event.target.value)}
              maxLength={500}
              rows={3}
              className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 py-2 text-sm text-[var(--admin-text)] outline-none transition placeholder:text-[var(--admin-faint)] focus:border-brand-500"
              placeholder="Npr. povraćaj robe"
            />
          </label>
          <ActionButton type="submit" disabled={busy} primary>Pripremi povraćaj</ActionButton>
        </form>
      ) : null}

      {refunds.length > 0 ? (
        <div className="mt-5 space-y-3 border-t border-[var(--admin-border)] pt-4">
          {refunds.map((refund) => (
            <div key={refund.refundId} className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-black text-[var(--admin-text)]">Refund #{refund.refundId} · {money(refund.amount, refund.currency)}</p>
                  <p className="mt-1 text-xs text-[var(--admin-faint)]">{refund.reason || "Bez navedenog razloga"} · ID kupca {maskBuyerId(refund.buyerId)}</p>
                </div>
                <AdminStatus value={refund.status} />
              </div>
              <div className="mt-3 text-xs text-[var(--admin-muted)]">
                {refund.items.map((item) => `${item.quantity} × ${item.productName}`).join(" · ") || "Samo poštarina"}
                {Number(refund.shippingAmount) > 0 ? ` · poštarina ${money(refund.shippingAmount, refund.currency)}` : ""}
              </div>
              {refund.status === "pending" && refund.executionMode === "manual" ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--admin-border)] pt-3">
                  <p className="max-w-md text-xs leading-5 text-amber-100/65">Klikni tek kada je povraćaj stvarno izvršen kupcu prenosom na račun. Tada se refund zaključava i fiskalna refundacija ide u obradu.</p>
                  <ActionButton type="button" disabled={busy} onClick={() => onConfirm(refund.refundId)} primary>Novac vraćen — potvrdi</ActionButton>
                </div>
              ) : null}
              {refund.failureReason && refund.status !== "succeeded" ? <p className="mt-3 text-xs text-rose-700 dark:text-rose-300">{refund.failureReason}</p> : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-xs text-[var(--admin-faint)]">Za ovu porudžbinu još nema povraćaja.</p>
      )}
    </AdminPanel>
  );
}

function maskBuyerId(value: string | null) {
  if (!value) return "—";
  const separator = value.indexOf(":");
  const code = separator >= 0 ? value.slice(0, separator) : "ID";
  const raw = separator >= 0 ? value.slice(separator + 1) : value;
  if (raw.length <= 4) return `${code}:••••`;
  return `${code}:${"•".repeat(Math.min(8, raw.length - 4))}${raw.slice(-4)}`;
}

function ConfirmDialog({
  busy,
  title,
  description,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[130] grid place-items-center p-4">
      <button type="button" className="absolute inset-0 bg-black/75" onClick={onClose} aria-label="Zatvori potvrdu" />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative w-full max-w-md rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Potvrda akcije</p>
            <h3 className="mt-2 text-xl font-black text-[var(--admin-text)]">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--admin-faint)]">{description}</p>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--admin-border)] text-[var(--admin-muted)]" aria-label="Zatvori">
            <X size={16} />
          </button>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <ActionButton type="button" disabled={busy} onClick={onClose}>Odustani</ActionButton>
          <ActionButton type="button" disabled={busy} onClick={onConfirm} primary>{confirmLabel}</ActionButton>
        </div>
      </div>
    </div>
  );
}

function StepUpDialog({ action, busy, onClose, onSubmit }: { action: FinancialAction; busy: boolean; onClose: () => void; onSubmit: (value: AdminStepUp) => void }) {
  const [password, setPassword] = useState("");
  const [secondFactor, setSecondFactor] = useState("");
  const labels: Record<FinancialAction, { title: string; note: string; button: string }> = {
    cancel: { title: "Otkaži porudžbinu", note: "Rezervisani lager će biti vraćen ako backend stanje to dozvoljava.", button: "Otkaži" },
    "refund-create": { title: "Pripremi povraćaj", note: "Proveri stavke i identifikaciju kupca. Refund još nije završen dok ne potvrdiš stvarni povraćaj novca.", button: "Pripremi refund" },
    "refund-confirm": { title: "Potvrdi povraćaj novca", note: "Potvrdi tek kada je novac stvarno vraćen kupcu prenosom na račun. Sistem tada pokreće fiskalnu Promet-Refundaciju kao bezgotovinski povraćaj.", button: "Potvrdi povraćaj" },
  };
  const copy = labels[action];

  function submit(event: FormEvent) {
    event.preventDefault();
    const factor = secondFactor.trim();
    if (!password || !factor) return;
    onSubmit({
      password,
      ...( /^\d{6}$/.test(factor) ? { code: factor } : { recoveryCode: factor } ),
    });
  }

  return (
    <div className="fixed inset-0 z-[130] grid place-items-center p-4">
      <button type="button" className="absolute inset-0 bg-black/75" onClick={onClose} aria-label="Zatvori sigurnosnu potvrdu" />
      <form onSubmit={submit} className="relative w-full max-w-md rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Sigurnosna potvrda</p>
            <h3 className="mt-2 text-xl font-black text-[var(--admin-text)]">{copy.title}</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--admin-muted)]">{copy.note}</p>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--admin-border)] text-[var(--admin-muted)]"><X size={16} /></button>
        </div>
        <div className="mt-5 space-y-4">
          <Field label="Admin lozinka" type="password" value={password} onChange={setPassword} required autoComplete="current-password" />
          <Field label="MFA ili recovery kod" value={secondFactor} onChange={setSecondFactor} required autoComplete="one-time-code" />
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <ActionButton type="button" disabled={busy} onClick={onClose}>Odustani</ActionButton>
          <ActionButton type="submit" disabled={busy || !password || !secondFactor.trim()} primary={action !== "cancel"} danger={action === "cancel"}>{copy.button}</ActionButton>
        </div>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required, autoComplete }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; autoComplete?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black uppercase tracking-[0.12em] text-[var(--admin-faint)]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        autoComplete={autoComplete}
        className="h-11 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] outline-none transition placeholder:text-[var(--admin-faint)] focus:border-brand-500"
      />
    </label>
  );
}

function ActionButton({ children, primary, danger, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; danger?: boolean }) {
  const tone = danger
    ? "border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
    : primary
      ? "border-brand-500 bg-brand-500 text-black hover:bg-brand-600"
      : "border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[var(--admin-muted)] hover:border-brand-500 hover:text-brand-300";
  return <button className={`inline-flex h-10 items-center justify-center rounded-xl border px-4 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-45 ${tone}`} {...props}>{children}</button>;
}

function SummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div className={`flex items-center justify-between gap-4 ${strong ? "pt-2 text-base font-black text-[var(--admin-text)]" : "text-[var(--admin-muted)]"}`}><span>{label}</span><span>{value}</span></div>;
}

function money(value: string, currency: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `${value} ${currency}`;
  return new Intl.NumberFormat("sr-RS", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("sr-RS", { dateStyle: "short", timeStyle: "short" }).format(date);
}

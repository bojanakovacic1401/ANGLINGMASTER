import { ChevronRight, ExternalLink, PackageCheck, RefreshCw, RotateCcw, ShieldCheck, Truck, X } from "lucide-react";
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
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminStatus } from "@/features/admin/components/AdminUi";

const POLL_MS = 15_000;

type FinancialAction = "cancel" | "paid" | "refund-create" | "refund-confirm";
type ShipmentStatus = "in_transit" | "out_for_delivery" | "delivered" | "exception" | "returned" | "cancelled";

export function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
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

  const pendingCount = useMemo(() => orders.filter((order) => order.status === "pending").length, [orders]);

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
        title="Porudžbine"
        description="Operativni pregled automatski potvrđenih COD porudžbina, obrade, trackinga, isporuke i evidencije naplate. Lista se automatski osvežava."
        actions={(
          <button
            type="button"
            onClick={() => void loadOrders(true)}
            disabled={refreshing}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-4 text-xs font-black text-white/70 transition hover:border-brand-500 hover:text-brand-400 disabled:opacity-50"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Osveži
          </button>
        )}
      />

      {pendingCount > 0 ? (
        <div className="mb-4 rounded-2xl border border-amber-400/20 bg-amber-400/10 px-5 py-4 text-sm text-amber-100">
          <strong>{pendingCount}</strong> {pendingCount === 1 ? "porudžbina čeka" : "porudžbine čekaju"} potvrdu.
        </div>
      ) : null}

      {error ? <AdminError message={error} /> : null}
      {loading ? <AdminLoading /> : null}

      {!loading && !error ? (
        <AdminPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.025] text-[10px] uppercase tracking-[0.16em] text-white/35">
                <tr>
                  <th className="px-5 py-4">Porudžbina</th>
                  <th className="px-5 py-4">Kupac</th>
                  <th className="px-5 py-4">Iznos</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Plaćanje</th>
                  <th className="px-5 py-4">Kreirana</th>
                  <th className="px-5 py-4 text-right">Akcija</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {orders.map((order) => (
                  <tr key={order.id} className="transition hover:bg-white/[0.018]">
                    <td className="px-5 py-4">
                      <p className="font-black text-white">{order.orderNumber}</p>
                      <p className="mt-1 text-xs text-white/35">#{order.id}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-bold text-white/80">{order.customerName}</p>
                      <p className="mt-1 text-xs text-white/35">{order.customerPhone}</p>
                    </td>
                    <td className="px-5 py-4 font-black text-brand-400">{money(order.totalAmount, order.currency)}</td>
                    <td className="px-5 py-4"><AdminStatus value={order.status} /></td>
                    <td className="px-5 py-4"><AdminStatus value={order.paymentStatus} /></td>
                    <td className="px-5 py-4 text-white/42">{formatDate(order.createdAt)}</td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openOrder(order.id)}
                        className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 px-3 text-xs font-black text-white/70 transition hover:border-brand-500 hover:text-brand-400"
                      >
                        Otvori <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {orders.length === 0 ? <p className="p-8 text-center text-sm text-white/40">Trenutno nema porudžbina.</p> : null}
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

  async function submitFinancial(stepUp: AdminStepUp) {
    if (!financialAction) return;
    const action = financialAction;
    setFinancialAction(null);

    if (action === "cancel") {
      await runAction(() => cancelAdminOrder(orderId, stepUp), "Porudžbina je otkazana.");
      return;
    }

    if (action === "paid") {
      await runAction(() => markAdminCashPaid(orderId, stepUp), "Plaćanje pouzećem je evidentirano.");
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
      <aside className="relative h-full w-full max-w-[720px] overflow-y-auto border-l border-white/10 bg-[#0b1014] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0b1014]/95 px-5 py-4 backdrop-blur-xl sm:px-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-brand-500">Porudžbina</p>
            <h2 className="mt-1 text-xl font-black text-white">{order?.orderNumber ?? `#${orderId}`}</h2>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/60 hover:text-white" aria-label="Zatvori">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-7">
          {error ? <AdminError message={error} /> : null}
          {success ? <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-300">{success}</div> : null}
          {loading ? <AdminLoading /> : null}

          {!loading && detail && order ? (
            <>
              <AdminPanel className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-white/35">Kreirana {order.createdAt ? formatDate(order.createdAt) : "—"}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <AdminStatus value={order.status} />
                      <AdminStatus value={order.paymentStatus} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-white/35">Ukupno</p>
                    <p className="mt-1 text-2xl font-black text-brand-400">{money(order.totalAmount, order.currency)}</p>
                  </div>
                </div>
              </AdminPanel>

              <div className="grid gap-5 md:grid-cols-2">
                <AdminPanel className="p-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-white/40">Kupac</h3>
                  <p className="mt-4 font-black text-white">{order.customerName}</p>
                  <a className="mt-2 block text-sm text-brand-400 hover:text-brand-300" href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a>
                  <a className="mt-1 block text-sm text-white/65 hover:text-white" href={`tel:${order.customerPhone}`}>{order.customerPhone}</a>
                </AdminPanel>
                <AdminPanel className="p-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-white/40">Dostava</h3>
                  <p className="mt-4 text-sm font-bold text-white">{order.addressLine ?? "—"}</p>
                  <p className="mt-1 text-sm text-white/55">{[order.postalCode, order.city].filter(Boolean).join(" ") || "—"}</p>
                  <p className="mt-3 text-xs text-white/35">{order.shippingMethod === "delivery" ? "Kurirska dostava" : "Lično preuzimanje"}</p>
                </AdminPanel>
              </div>

              <AdminPanel className="overflow-hidden">
                <div className="border-b border-white/10 px-5 py-4">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-white/40">Stavke porudžbine</h3>
                </div>
                <div className="divide-y divide-white/[0.07]">
                  {detail.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <div>
                        <p className="font-bold text-white">{item.quantity} × {item.productName}</p>
                        <p className="mt-1 text-xs text-white/35">{item.sku}</p>
                      </div>
                      <p className="font-black text-white/75">{money((Number(item.unitPrice) * item.quantity).toFixed(2), order.currency)}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 border-t border-white/10 bg-white/[0.02] px-5 py-4 text-sm">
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
                      <h3 className="font-black text-white">Dodaj broj za praćenje</h3>
                      <p className="text-xs text-white/40">Kada u Pošti Srbije napraviš pošiljku i dobiješ prijemni broj, unesi ga ovde. Čuvanjem se pošiljka odmah označava kao poslata i kupac dobija tracking email.</p>
                    </div>
                  </div>
                  <form onSubmit={submitShipment} className="mt-5 grid gap-4">
                    <div className="rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.12em] text-white/35">Kurirska služba</p>
                      <p className="mt-1 text-sm font-black text-white">Pošta Srbije</p>
                    </div>
                    <Field label="Broj za praćenje / prijemni broj" value={trackingNumber} onChange={setTrackingNumber} required />
                    <p className="-mt-2 text-xs leading-5 text-white/35">To je broj sa potvrde/etikete Pošte koji identifikuje paket. Tracking link ka zvaničnoj stranici Pošte dodaje se automatski; URL ne unosiš ručno.</p>
                    <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-500 px-5 text-sm font-black text-white transition hover:bg-brand-600 disabled:opacity-50">
                      <PackageCheck size={17} /> Sačuvaj pošiljku
                    </button>
                  </form>
                </AdminPanel>
              ) : null}

              {shipments.length > 0 ? (
                <AdminPanel className="p-5">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-white/40">Istorija dostave</h3>
                  <div className="mt-4 space-y-4">
                    {shipments.map(({ shipment, events }) => (
                      <div key={shipment.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-black text-white">{shipment.carrier} · {shipment.trackingNumber}</p>
                            <p className="mt-1 text-xs text-white/35">Pošiljka #{shipment.id}</p>
                          </div>
                          <AdminStatus value={shipment.status} />
                        </div>
                        {shipment.trackingUrl ? (
                          <a href={shipment.trackingUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-400 hover:text-brand-300">
                            Otvori tracking <ExternalLink size={12} />
                          </a>
                        ) : null}
                        <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-3">
                          {events.slice().reverse().map((event) => (
                            <div key={event.id} className="flex items-start justify-between gap-3 text-xs">
                              <span className="text-white/55">{event.status}{event.location ? ` · ${event.location}` : ""}</span>
                              <span className="whitespace-nowrap text-white/30">{event.occurredAt ? formatDate(event.occurredAt) : "—"}</span>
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
          onClose={() => setConfirmOrderOpen(false)}
          onConfirm={() => void confirmOrder()}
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
  onFinancial,
  onShipmentStatus,
}: {
  order: AdminOrderDetail["order"];
  shipment: AdminShipmentDetail | null;
  busy: boolean;
  onConfirm: () => void;
  onFinancial: (action: FinancialAction) => void;
  onShipmentStatus: (status: ShipmentStatus, message: string) => void;
}) {
  const shipmentStatus = shipment?.shipment.status;
  const canCancelOrder = ["pending", "confirmed", "processing"].includes(order.status) && !shipment;

  return (
    <AdminPanel className="p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.05] text-white/70"><ShieldCheck size={19} /></span>
        <div>
          <h3 className="font-black text-white">Workflow</h3>
          <p className="text-xs text-white/40">Bez Pošta API-ja ovde ručno beležiš samo konačan ishod isporuke.</p>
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
          <ActionButton disabled={busy} onClick={() => onFinancial("paid")} primary>Evidentiraj pouzeće kao plaćeno</ActionButton>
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
            <h3 className="font-black text-white">Povraćaj / refundacija</h3>
            <p className="text-xs text-white/40">Za naplaćeno pouzeće. Delimični i puni povraćaj koriste isti kontrolisani workflow.</p>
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
        <form onSubmit={(event) => { event.preventDefault(); onPrepare(); }} className="mt-5 space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-white/40">Stavke za povraćaj</p>
            <div className="mt-3 space-y-3">
              {items.map((item) => {
                const alreadyRefunded = refundedByItem.get(item.id) ?? 0;
                const remaining = Math.max(0, item.quantity - alreadyRefunded);
                return (
                  <div key={item.id} className="grid items-center gap-3 rounded-xl border border-white/[0.07] p-3 sm:grid-cols-[1fr_110px]">
                    <div>
                      <p className="text-sm font-bold text-white">{item.productName}</p>
                      <p className="mt-1 text-xs text-white/35">Preostalo za refund: {remaining} · {item.sku}</p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={remaining}
                      step={1}
                      value={quantities[item.id] ?? 0}
                      disabled={remaining === 0 || busy}
                      onChange={(event) => onQuantity(item.id, Math.min(remaining, Math.max(0, Number(event.target.value || 0))))}
                      className="h-10 rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus:border-brand-500 disabled:opacity-40"
                      aria-label={`Količina za refund: ${item.productName}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {Number(order.shippingCost) > 0 ? (
            <label className="flex items-start gap-3 rounded-xl border border-white/[0.07] p-3 text-sm text-white/65">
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
            <span className="mb-2 block text-xs font-black uppercase tracking-[0.12em] text-white/40">Razlog (opciono)</span>
            <textarea
              value={reason}
              onChange={(event) => onReason(event.target.value)}
              maxLength={500}
              rows={3}
              className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-brand-500"
              placeholder="Npr. povraćaj robe"
            />
          </label>
          <ActionButton type="submit" disabled={busy} primary>Pripremi povraćaj</ActionButton>
        </form>
      ) : null}

      {refunds.length > 0 ? (
        <div className="mt-5 space-y-3 border-t border-white/[0.07] pt-4">
          {refunds.map((refund) => (
            <div key={refund.refundId} className="rounded-xl border border-white/[0.07] bg-black/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-black text-white">Refund #{refund.refundId} · {money(refund.amount, refund.currency)}</p>
                  <p className="mt-1 text-xs text-white/35">{refund.reason || "Bez navedenog razloga"} · ID kupca {maskBuyerId(refund.buyerId)}</p>
                </div>
                <AdminStatus value={refund.status} />
              </div>
              <div className="mt-3 text-xs text-white/45">
                {refund.items.map((item) => `${item.quantity} × ${item.productName}`).join(" · ") || "Samo poštarina"}
                {Number(refund.shippingAmount) > 0 ? ` · poštarina ${money(refund.shippingAmount, refund.currency)}` : ""}
              </div>
              {refund.status === "pending" && refund.executionMode === "manual" ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
                  <p className="max-w-md text-xs leading-5 text-amber-100/65">Klikni tek kada je povraćaj stvarno izvršen kupcu prenosom na račun. Tada se refund zaključava i fiskalna refundacija ide u obradu.</p>
                  <ActionButton type="button" disabled={busy} onClick={() => onConfirm(refund.refundId)} primary>Novac vraćen — potvrdi</ActionButton>
                </div>
              ) : null}
              {refund.failureReason && refund.status !== "succeeded" ? <p className="mt-3 text-xs text-rose-300">{refund.failureReason}</p> : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-xs text-white/35">Za ovu porudžbinu još nema povraćaja.</p>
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

function ConfirmDialog({ busy, onClose, onConfirm }: { busy: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-[130] grid place-items-center p-4">
      <button type="button" className="absolute inset-0 bg-black/75" onClick={onClose} aria-label="Zatvori potvrdu" />
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-order-title" className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#11181d] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Potvrda akcije</p>
            <h3 id="confirm-order-title" className="mt-2 text-xl font-black text-white">Potvrdi porudžbinu</h3>
            <p className="mt-2 text-sm leading-6 text-white/50">Jeste li sigurni da želite da potvrdite ovu porudžbinu? Porudžbina će odmah preći u obradu, a rezervisani lager će biti definitivno potvrđen.</p>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-white/55" aria-label="Zatvori">
            <X size={16} />
          </button>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <ActionButton type="button" disabled={busy} onClick={onClose}>Odustani</ActionButton>
          <ActionButton type="button" disabled={busy} onClick={onConfirm} primary>Da, potvrdi</ActionButton>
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
    paid: { title: "Evidentiraj naplatu", note: "Evidentira da je kurir/poslovnica predala naplaćeni iznos. Fiskalni račun se za COD dostavu pokreće pri potvrđenoj isporuci.", button: "Evidentiraj" },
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
      <form onSubmit={submit} className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#11181d] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Sigurnosna potvrda</p>
            <h3 className="mt-2 text-xl font-black text-white">{copy.title}</h3>
            <p className="mt-2 text-sm leading-6 text-white/45">{copy.note}</p>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-white/55"><X size={16} /></button>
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
      <span className="mb-2 block text-xs font-black uppercase tracking-[0.12em] text-white/40">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        autoComplete={autoComplete}
        className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-brand-500"
      />
    </label>
  );
}

function ActionButton({ children, primary, danger, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; danger?: boolean }) {
  const tone = danger
    ? "border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
    : primary
      ? "border-brand-500 bg-brand-500 text-white hover:bg-brand-600"
      : "border-white/10 bg-white/[0.03] text-white/70 hover:border-brand-500 hover:text-brand-300";
  return <button className={`inline-flex h-10 items-center justify-center rounded-xl border px-4 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-45 ${tone}`} {...props}>{children}</button>;
}

function SummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div className={`flex items-center justify-between gap-4 ${strong ? "pt-2 text-base font-black text-white" : "text-white/55"}`}><span>{label}</span><span>{value}</span></div>;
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

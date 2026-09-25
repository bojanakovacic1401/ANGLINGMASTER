import {
  AlertTriangle,
  ArrowUpRight,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  Truck,
  Boxes,
  CheckCircle2,
  Clock3,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AdminError,
  AdminLoading,
  AdminPanel,
  AdminPanelHeader,
  AdminStatus,
  MetricCard,
} from "@/features/admin/components/AdminUi";
import {
  adminErrorMessage,
  getAdminDashboard,
  getAdminOrders,
  type AdminDashboardMetrics,
  type AdminOrder,
} from "@/features/admin/admin.service";

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardMetrics | null>(null);
  const [recentOrders, setRecentOrders] = useState<AdminOrder[]>([]);
  const [error, setError] = useState("");
  const [ordersError, setOrdersError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const refreshing = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    refreshing.current = true;
    setLoading(true); setError(""); setOrdersError("");
    Promise.allSettled([
      getAdminDashboard(controller.signal),
      getAdminOrders({ page: 1, pageSize: 6 }, controller.signal),
    ]).then(([metrics, orders]) => {
      if (!active) return;
      if (metrics.status === "fulfilled") { setData(metrics.value); setUpdatedAt(new Date()); }
      else setError(adminErrorMessage(metrics.reason));
      if (orders.status === "fulfilled") setRecentOrders(orders.value.orders);
      else setOrdersError(adminErrorMessage(orders.reason));
      setLoading(false); refreshing.current = false;
    });
    return () => { active = false; controller.abort(); };
  }, [reload]);

  function refresh() {
    if (refreshing.current) return;
    refreshing.current = true;
    setLoading(true);
    setReload(value => value + 1);
  }

  const trend = useMemo(() => buildTrend(data?.orderTrend ?? []), [data?.orderTrend]);
  const trendValue = trend.reduce((sum, day) => sum + day.value, 0);
  const trendOrders = trend.reduce((sum, day) => sum + day.orders, 0);

  return (
    <div className="av-dashboard">
      <section className="av-hero" aria-labelledby="admin-heading">
        <div className="av-hero-copy">
          <p className="av-eyebrow">ANGLING MASTER · ADMIN CENTAR</p>
          <h1 id="admin-heading">Pregled poslovanja</h1>
          <p>Svaka porudžbina. Svaki proizvod. Sve na jednom mestu.</p>
          <div className="av-hero-actions">
            <Link to="/admin/proizvodi" className="av-button av-button--primary"><Boxes size={17} /> Upravljaj katalogom <ArrowRight size={16} /></Link>
            <Link to="/admin/porudzbine" className="av-button av-button--glass">Porudžbine <ArrowUpRight size={16} /></Link>
          </div>
        </div>
        <span className="av-hero-label"><ShieldCheck size={15} /> Administratorski prostor</span>
      </section>

      <div className="av-dashboard-toolbar">
        <span>{loading ? "Učitavanje pregleda…" : error ? "Pregled nije osvežen" : updatedAt ? `Pregled osvežen u ${new Intl.DateTimeFormat("sr-Latn-RS", { hour: "2-digit", minute: "2-digit" }).format(updatedAt)}` : "Pregled poslovanja"}{!loading && error && data ? " · prikazani su prethodno učitani podaci" : ""}</span>
        <button type="button" className="av-refresh" disabled={loading} onClick={refresh}><RefreshCw size={14} className={loading ? "av-spinning" : ""} />{loading ? "Osvežavanje…" : "Osveži pregled"}</button>
      </div>
      {error ? <AdminError message={error} /> : null}
      {!data && loading ? <AdminLoading /> : null}
      {!data && !loading && error ? <button type="button" className="av-button av-button--primary" onClick={refresh}>Pokušaj ponovo <RefreshCw size={16} /></button> : null}

      {data ? (
        <div className="space-y-5">
          <div className="av-metrics">
            <MetricCard
              label="Porudžbine danas"
              value={data.orders.createdToday}
              note={`${data.orders.createdLast7Days} u poslednjih 7 dana`}
              icon={ShoppingBag}
              accent="brand"
            />
            <MetricCard
              label="U obradi"
              value={data.orders.processing}
              note={`${data.orders.delivered} ukupno isporučeno`}
              icon={Clock3}
              accent={data.orders.processing > 0 ? "warning" : "neutral"}
            />
            <MetricCard
              label="Evidentirano naplaćeno"
              value={money(data.money.providerNetCaptured)}
              note={`Refundirano ${money(data.money.successfulRefunds)}`}
              icon={ReceiptText}
              accent="positive"
            />
            <MetricCard
              label="Aktivni proizvodi"
              value={data.products.active}
              note={`${data.products.lowStock} niska zaliha · ${data.products.outOfStock} bez zalihe`}
              icon={Boxes}
              accent={data.products.lowStock + data.products.outOfStock > 0 ? "warning" : "neutral"}
            />
            <MetricCard
              label="Aktivni korisnici"
              value={data.users.active}
              note={`${data.users.total} ukupno · ${data.users.admins} admin`}
              icon={Users}
            />
          </div>

          <nav className="av-shortcuts" aria-label="Brze admin prečice">
            <Shortcut to="/admin/porudzbine" tone="orders" icon={ShoppingBag} title="Porudžbine" description="Prati kupovine i obradi porudžbine." />
            <Shortcut to="/admin/proizvodi" tone="products" icon={Boxes} title="Katalog proizvoda" description="Uredi proizvode, cene i zalihe." />
            <Shortcut to="/admin/isporuke" tone="shipments" icon={Truck} title="Isporuke" description="Prati pošiljke od slanja do dostave." />
            <Shortcut to="/admin/korisnici" tone="users" icon={Users} title="Korisnici" description="Pregled naloga i pristupa prodavnici." />
          </nav>

          <div className="av-overview-grid">
            <AdminPanel className="overflow-hidden">
              <AdminPanelHeader
                eyebrow="POSLEDNJIH 14 DANA"
                title="Vrednost kreiranih porudžbina"
                description="Bruto vrednost porudžbina po danu; ne predstavlja nužno naplaćen prihod."
                action={(
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase tracking-[0.15em] text-[var(--admin-muted)]">14 dana</p>
                    <p className="mt-1 text-sm font-black text-[var(--admin-text)]">{money(String(trendValue))}</p>
                  </div>
                )}
              />
              <div className="p-5 sm:p-6">
                <SalesChart data={trend} />
                <div className="mt-5 grid grid-cols-3 divide-x divide-[var(--admin-border)] border-t border-[var(--admin-border)] pt-4">
                  <ChartFootStat label="Porudžbine" value={String(trendOrders)} />
                  <ChartFootStat label="Prosek / dan" value={(trendOrders / 14).toFixed(1).replace(".0", "")} />
                  <ChartFootStat label="Prosek / porudžbini" value={trendOrders > 0 ? money(String(trendValue / trendOrders)) : money("0")} />
                </div>
              </div>
            </AdminPanel>

            <AdminPanel className="overflow-hidden">
              <AdminPanelHeader
                eyebrow="SISTEM"
                title="Operativno zdravlje"
                description="Stavke koje traže pažnju administratora."
              />
              <div className="p-4">
                <HealthRow icon={AlertTriangle} label="Neuspešni emailovi" value={data.operations.failedEmails} />
                <HealthRow icon={ReceiptText} label="Fiskalni poslovi sa greškom" value={data.operations.failedFiscalJobs} />
                <HealthRow icon={PackageCheck} label="Problemi sa isporukom" value={data.operations.shipmentExceptions} />
                <HealthRow icon={TrendingUp} label="Otvoreni refundi" value={data.operations.pendingRefunds} />
                <HealthRow icon={CheckCircle2} label="Neusaglašena plaćanja" value={data.operations.unresolvedPaymentReconciliations} />
              </div>
            </AdminPanel>
          </div>

          <div className="av-overview-grid">
            <AdminPanel className="overflow-hidden">
              <AdminPanelHeader
                eyebrow="PRODAJA"
                title="Poslednje porudžbine"
                description="Najnovije porudžbine u prodavnici."
                action={<Link to="/admin/porudzbine" className="text-xs font-black text-brand-400 hover:text-brand-300">Sve porudžbine →</Link>}
              />
              {ordersError ? <div className="p-5"><AdminError message={`Porudžbine nisu osvežene. ${ordersError}`} /><button type="button" disabled={loading} onClick={refresh} className="av-refresh"><RefreshCw size={14} /> Pokušaj ponovo</button></div> : null}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[9px] font-black uppercase tracking-[0.14em] text-[var(--admin-muted)]">
                    <tr>
                      <th className="px-5 py-3">Referenca</th>
                      <th className="px-4 py-3">Kupac</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Iznos</th>
                      <th className="px-5 py-3 text-right">Vreme</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--admin-border)]">
                    {recentOrders.map((order) => (
                      <tr key={order.id} className="transition hover:bg-[var(--admin-subtle)]">
                        <td className="px-5 py-3.5">
                          <Link to={`/admin/porudzbine?order=${order.id}`} className="font-mono text-[11px] font-bold text-[var(--admin-text)] hover:text-brand-400">{shortRef(order.orderNumber)}</Link>
                        </td>
                        <td className="px-4 py-3.5"><p className="font-bold text-[var(--admin-text)]">{order.customerName}</p><p className="mt-0.5 text-[11px] text-[var(--admin-muted)]">{order.customerPhone}</p></td>
                        <td className="px-4 py-3.5"><AdminStatus value={order.status} /></td>
                        <td className="px-4 py-3.5 font-black text-[var(--admin-text)]">{money(order.totalAmount, order.currency)}</td>
                        <td className="px-5 py-3.5 text-right text-xs text-[var(--admin-muted)]">{relativeDate(order.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {recentOrders.length === 0 && !ordersError ? <div className="p-8 text-center text-sm text-[var(--admin-muted)]">Još nema porudžbina.</div> : null}
            </AdminPanel>

            <AdminPanel className="overflow-hidden">
              <AdminPanelHeader eyebrow="KATALOG" title="Stanje zaliha" description="Brzi pregled spremnosti kataloga." />
              <div className="space-y-1 p-4">
                <InventoryRow label="Aktivni proizvodi" value={data.products.active} total={Math.max(data.products.total, 1)} />
                <InventoryRow label="Niska zaliha" value={data.products.lowStock} total={Math.max(data.products.active, 1)} warning />
                <InventoryRow label="Bez zalihe" value={data.products.outOfStock} total={Math.max(data.products.active, 1)} danger />
              </div>
              <div className="border-t border-[var(--admin-border)] px-4 py-3">
                <Link to="/admin/proizvodi" className="inline-flex items-center gap-1 text-xs font-black text-[var(--admin-soft)] transition hover:text-brand-400">Otvori katalog <ArrowUpRight size={13} /></Link>
              </div>
            </AdminPanel>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Shortcut({ to, tone, icon: Icon, title, description }: { to: string; tone: string; icon: LucideIcon; title: string; description: string }) {
  return <Link to={to} className={`av-shortcut av-shortcut--${tone}`}><span className="av-shortcut-icon"><Icon size={23} /></span><h2>{title}</h2><p>{description}</p><span className="av-shortcut-link">Otvori <ArrowRight size={15} /></span></Link>;
}

type TrendPoint = { date: string; label: string; orders: number; value: number };

function buildTrend(raw: AdminDashboardMetrics["orderTrend"]): TrendPoint[] {
  const byDate = new Map(raw.map((item) => [item.date, item]));
  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (13 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const item = byDate.get(key);
    return {
      date: key,
      label: new Intl.DateTimeFormat("sr-Latn-RS", { day: "2-digit", month: "short" }).format(date).replace(".", ""),
      orders: item?.orders ?? 0,
      value: Number(item?.orderValue ?? 0) || 0,
    };
  });
}

function SalesChart({ data }: { data: TrendPoint[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const height = 205;
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const labelStep = width < 500 ? 4 : 2;
  const padX = 22;
  const padTop = 18;
  const padBottom = 38;
  const chartHeight = height - padTop - padBottom;
  const max = Math.max(...data.map((point) => point.value), 1);
  const xStep = (width - padX * 2) / Math.max(data.length - 1, 1);
  const points = data.map((point, index) => ({
    ...point,
    x: padX + index * xStep,
    y: padTop + chartHeight - (point.value / max) * chartHeight,
  }));
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = `${line} L${points[points.length - 1]?.x ?? padX},${padTop + chartHeight} L${points[0]?.x ?? padX},${padTop + chartHeight} Z`;

  return (
    <div ref={container} className="av-chart relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full overflow-visible" role="img" aria-label="Graf vrednosti porudžbina za poslednjih 14 dana">
        <defs>
          <linearGradient id="admin-sales-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padTop + chartHeight * ratio;
          return <line key={ratio} x1={padX} x2={width - padX} y1={y} y2={y} stroke="var(--admin-border)" strokeWidth="1" />;
        })}
        <path d={area} fill="url(#admin-sales-area)" />
        <path d={line} fill="none" stroke="var(--brand)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => (
          <g key={point.date}><title>{point.label}: {money(String(point.value))}, {point.orders} porudžbina</title>
            <circle cx={point.x} cy={point.y} r={point.value > 0 ? 3.5 : 2} fill={point.value > 0 ? "#ff9a4d" : "var(--admin-faint)"} stroke="var(--admin-surface)" strokeWidth="2" />
            {(index % labelStep === 0 && index < points.length - 2) || index === points.length - 1 ? (
              <text x={point.x} y={height - 10} fill="var(--admin-muted)" fontSize="9" textAnchor="middle" fontWeight="700">{point.label}</text>
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}

function ChartFootStat({ label, value }: { label: string; value: string }) {
  return <div className="px-3 first:pl-0 last:pr-0"><p className="text-[9px] font-black uppercase tracking-[0.15em] text-[var(--admin-faint)]">{label}</p><p className="mt-1.5 truncate text-sm font-black text-[var(--admin-text)]">{value}</p></div>;
}

function HealthRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
  const healthy = value === 0;
  return (
    <div className="flex items-center gap-3 border-b border-[var(--admin-border)] px-1 py-3.5 last:border-0">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${healthy ? "border-emerald-500/15 bg-emerald-500/[0.06] text-emerald-700 dark:text-emerald-300" : "border-amber-500/20 bg-amber-500/[0.08] text-amber-700 dark:text-amber-200"}`}><Icon size={15} /></span>
      <span className="min-w-0 flex-1 text-xs font-bold text-[var(--admin-soft)]">{label}</span>
      <span className={`text-sm font-black ${healthy ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-200"}`}>{value}</span>
    </div>
  );
}

function InventoryRow({ label, value, total, warning, danger }: { label: string; value: number; total: number; warning?: boolean; danger?: boolean }) {
  const percent = Math.min(100, Math.max(0, (value / total) * 100));
  const bar = danger ? "bg-rose-400" : warning ? "bg-amber-300" : "bg-brand-500";
  return (
    <div className="rounded-lg px-1 py-3">
      <div className="flex items-center justify-between gap-4"><span className="text-xs font-bold text-[var(--admin-soft)]">{label}</span><span className="text-xs font-black text-[var(--admin-text)]">{value}</span></div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--admin-subtle)]"><div className={`h-full rounded-full ${bar}`} style={{ width: `${percent}%` }} /></div>
    </div>
  );
}

function shortRef(value: string) {
  if (value.length <= 16) return value;
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function money(value: string, currency = "RSD") {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `${value} ${currency}`;
  return new Intl.NumberFormat("sr-Latn-RS", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

function relativeDate(value: string) {
  const date = new Date(value);
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (Number.isNaN(diffMinutes)) return "—";
  if (diffMinutes < 1) return "upravo";
  if (diffMinutes < 60) return `pre ${diffMinutes} min`;
  const hours = Math.floor(diffMinutes / 60);
  if (hours < 24) return `pre ${hours} h`;
  return new Intl.DateTimeFormat("sr-Latn-RS", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(date);
}

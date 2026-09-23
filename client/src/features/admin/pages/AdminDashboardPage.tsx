import {
  AlertTriangle,
  ArrowUpRight,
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
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AdminError,
  AdminLoading,
  AdminPageHeader,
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

  useEffect(() => {
    Promise.all([
      getAdminDashboard(),
      getAdminOrders({ page: 1, pageSize: 6 }),
    ])
      .then(([metrics, orders]) => {
        setData(metrics);
        setRecentOrders(orders.orders);
      })
      .catch((e) => setError(adminErrorMessage(e)));
  }, []);

  const trend = useMemo(() => buildTrend(data?.orderTrend ?? []), [data?.orderTrend]);
  const trendValue = trend.reduce((sum, day) => sum + day.value, 0);
  const trendOrders = trend.reduce((sum, day) => sum + day.orders, 0);

  return (
    <>
      <AdminPageHeader
        eyebrow="CONTROL CENTER"
        title="Pregled poslovanja"
        description="Operativni pregled prodaje, porudžbina, zaliha i sistemskih upozorenja na jednom mestu."
        actions={(
          <>
            <Link to="/admin/porudzbine" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-3)] px-4 text-xs font-black text-[var(--admin-text)] transition hover:border-brand-500/40 hover:text-brand-400">
              Porudžbine <ArrowUpRight size={14} />
            </Link>
            <Link to="/admin/proizvodi" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-xs font-black text-black transition hover:bg-brand-400">
              <Boxes size={15} /> Upravljaj katalogom
            </Link>
          </>
        )}
      />

      {error ? <AdminError message={error} /> : null}
      {!data && !error ? <AdminLoading /> : null}

      {data ? (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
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

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.75fr)]">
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
                <HealthRow icon={CheckCircle2} label="Payment reconciliation" value={data.operations.unresolvedPaymentReconciliations} />
              </div>
            </AdminPanel>
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
            <AdminPanel className="overflow-hidden">
              <AdminPanelHeader
                eyebrow="LIVE OPERACIJE"
                title="Poslednje porudžbine"
                description="Najnovije porudžbine iz baze."
                action={<Link to="/admin/porudzbine" className="text-xs font-black text-brand-400 hover:text-brand-300">Sve porudžbine →</Link>}
              />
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
              {recentOrders.length === 0 ? <div className="p-8 text-center text-sm text-[var(--admin-muted)]">Još nema porudžbina.</div> : null}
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
    </>
  );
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
      label: new Intl.DateTimeFormat("sr-RS", { day: "2-digit", month: "short" }).format(date).replace(".", ""),
      orders: item?.orders ?? 0,
      value: Number(item?.orderValue ?? 0) || 0,
    };
  });
}

function SalesChart({ data }: { data: TrendPoint[] }) {
  const width = 760;
  const height = 250;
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
    <div className="relative h-[250px] w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full overflow-visible" role="img" aria-label="Graf vrednosti porudžbina za poslednjih 14 dana">
        <defs>
          <linearGradient id="admin-sales-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padTop + chartHeight * ratio;
          return <line key={ratio} x1={padX} x2={width - padX} y1={y} y2={y} stroke="rgba(255,255,255,.06)" strokeWidth="1" />;
        })}
        <path d={area} fill="url(#admin-sales-area)" />
        <path d={line} fill="none" stroke="var(--brand)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => (
          <g key={point.date}>
            <circle cx={point.x} cy={point.y} r={point.value > 0 ? 3.5 : 2} fill={point.value > 0 ? "#ff9a4d" : "var(--admin-faint)"} stroke="var(--admin-surface)" strokeWidth="2" />
            {index % 2 === 0 || index === points.length - 1 ? (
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
  return new Intl.NumberFormat("sr-RS", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

function relativeDate(value: string) {
  const date = new Date(value);
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (Number.isNaN(diffMinutes)) return "—";
  if (diffMinutes < 1) return "upravo";
  if (diffMinutes < 60) return `pre ${diffMinutes} min`;
  const hours = Math.floor(diffMinutes / 60);
  if (hours < 24) return `pre ${hours} h`;
  return new Intl.DateTimeFormat("sr-RS", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(date);
}

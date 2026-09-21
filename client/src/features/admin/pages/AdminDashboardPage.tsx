import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, Boxes, ClipboardList, CreditCard, Users } from "lucide-react";
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, MetricCard } from "@/features/admin/components/AdminUi";
import { adminErrorMessage, getAdminDashboard, type AdminDashboardMetrics } from "@/features/admin/admin.service";

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardMetrics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAdminDashboard().then(setData).catch((e) => setError(adminErrorMessage(e)));
  }, []);

  return (
    <>
      <AdminPageHeader title="Dashboard" description="Pregled prodavnice, zaliha, porudžbina i operativnih upozorenja iz tvog postojećeg backend API-ja." />
      {error ? <AdminError message={error} /> : null}
      {!data && !error ? <AdminLoading /> : null}
      {data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Korisnici" value={data.users.total} note={`${data.users.active} aktivnih · ${data.users.admins} admin`} />
            <MetricCard label="Proizvodi" value={data.products.total} note={`${data.products.active} aktivnih · ${data.products.outOfStock} bez zalihe`} />
            <MetricCard label="Porudžbine" value={data.orders.total} note={`${data.orders.createdToday} danas · ${data.orders.createdLast7Days} u 7 dana`} />
            <MetricCard label="Neto naplaćeno" value={`${data.money.providerNetCaptured} RSD`} note={`Refundirano: ${data.money.successfulRefunds} RSD`} />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
            <AdminPanel className="p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <Boxes size={20} className="text-brand-500" />
                <div>
                  <h2 className="font-black text-white">Stanje kataloga</h2>
                  <p className="text-xs text-white/40">Brza kontrola proizvoda i zaliha</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <MiniStat icon={<Boxes size={17} />} label="Aktivni proizvodi" value={data.products.active} />
                <MiniStat icon={<AlertTriangle size={17} />} label="Niske zalihe" value={data.products.lowStock} />
                <MiniStat icon={<ClipboardList size={17} />} label="Porudžbine na čekanju" value={data.orders.pending} />
                <MiniStat icon={<CreditCard size={17} />} label="Obrada porudžbina" value={data.orders.processing} />
              </div>
            </AdminPanel>

            <AdminPanel className="p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <AlertTriangle size={20} className="text-brand-500" />
                <div>
                  <h2 className="font-black text-white">Operativna upozorenja</h2>
                  <p className="text-xs text-white/40">Stavke koje traže proveru</p>
                </div>
              </div>
              <div className="space-y-3">
                <OpsRow label="Refundacije na čekanju" value={data.operations.pendingRefunds} />
                <OpsRow label="Neuspešni emailovi" value={data.operations.failedEmails} />
                <OpsRow label="Fiscal poslovi sa greškom" value={data.operations.failedFiscalJobs} />
                <OpsRow label="Problemi sa isporukom" value={data.operations.shipmentExceptions} />
                <OpsRow label="Payment reconciliation" value={data.operations.unresolvedPaymentReconciliations} />
              </div>
            </AdminPanel>
          </div>
        </div>
      ) : null}
    </>
  );
}

function MiniStat({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/10 text-brand-500">{icon}</span>
      <div>
        <p className="text-xs text-white/45">{label}</p>
        <p className="mt-0.5 text-lg font-black text-white">{value}</p>
      </div>
    </div>
  );
}

function OpsRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-3">
      <span className="text-sm text-white/58">{label}</span>
      <span className={value > 0 ? "font-black text-amber-300" : "font-black text-emerald-400"}>{value}</span>
    </div>
  );
}

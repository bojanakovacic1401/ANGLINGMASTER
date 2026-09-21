import { useEffect, useState, type ReactNode } from "react";
import {
  adminErrorMessage,
  getAdminAuditLogs,
  getAdminOrders,
  getAdminPayments,
  getAdminShipments,
  getAdminUsers,
  type AdminAuditLog,
  type AdminOrder,
  type AdminPayment,
  type AdminShipment,
  type AdminUser,
} from "@/features/admin/admin.service";
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminStatus } from "@/features/admin/components/AdminUi";

export function AdminUsersPage() {
  return (
    <DataPage<AdminUser>
      title="Korisnici"
      description="Pregled naloga, uloga, verifikacije i statusa korisnika."
      load={async () => (await getAdminUsers({ page: 1, pageSize: 100 })).users}
      columns={[
        ["Korisnik", (item) => <><p className="font-bold text-white">{item.name} {item.lastname}</p><p className="mt-1 text-xs text-white/35">@{item.username} · {item.email}</p></>],
        ["Uloga", (item) => <AdminStatus value={item.role} />],
        ["Aktivan", (item) => <AdminStatus value={item.isActive} />],
        ["Email", (item) => <AdminStatus value={item.emailVerifiedAt ? "verified" : "unverified"} />],
        ["MFA", (item) => <span className="text-white/55">{item.mfaEnabled ? "Uključen" : "Isključen"}</span>],
      ]}
    />
  );
}

export function AdminOrdersPage() {
  return (
    <DataPage<AdminOrder>
      title="Porudžbine"
      description="Pregled kupaca, iznosa, plaćanja, dostave i statusa porudžbina."
      load={async () => (await getAdminOrders({ page: 1, pageSize: 100 })).orders}
      columns={[
        ["Porudžbina", (item) => <><p className="font-black text-white">{item.orderNumber}</p><p className="mt-1 text-xs text-white/35">#{item.id}</p></>],
        ["Kupac", (item) => <><p className="font-bold text-white/80">{item.customerName}</p><p className="mt-1 text-xs text-white/35">{item.customerEmail}</p></>],
        ["Iznos", (item) => <span className="font-black text-brand-400">{item.totalAmount} {item.currency}</span>],
        ["Status", (item) => <AdminStatus value={item.status} />],
        ["Plaćanje", (item) => <AdminStatus value={item.paymentStatus} />],
        ["Dostava", (item) => <span className="text-white/55">{item.shippingMethod}</span>],
      ]}
    />
  );
}

export function AdminPaymentsPage() {
  return (
    <DataPage<AdminPayment>
      title="Plaćanja"
      description="Pregled payment provider zapisa i statusa naplate."
      load={async () => (await getAdminPayments({ page: 1, pageSize: 100 })).payments}
      columns={[
        ["Porudžbina", (item) => <span className="font-black text-white">{item.orderNumber}</span>],
        ["Provider", (item) => <span className="text-white/55">{item.provider}</span>],
        ["Iznos", (item) => <span className="font-black text-brand-400">{item.amount} {item.currency}</span>],
        ["Status", (item) => <AdminStatus value={item.status} />],
        ["Datum", (item) => <span className="text-white/42">{formatDate(item.createdAt)}</span>],
      ]}
    />
  );
}

export function AdminShipmentsPage() {
  return (
    <DataPage<AdminShipment>
      title="Isporuke"
      description="Praćenje pošiljki, kurira i statusa isporuke."
      load={async () => (await getAdminShipments({ page: 1, pageSize: 100 })).shipments}
      columns={[
        ["Porudžbina", (item) => <span className="font-black text-white">{item.orderNumber}</span>],
        ["Kurir", (item) => <><p className="font-bold text-white/75">{item.carrier}</p><p className="mt-1 text-xs text-white/35">{item.provider}</p></>],
        ["Tracking", (item) => item.trackingUrl ? <a href={item.trackingUrl} target="_blank" rel="noreferrer" className="font-bold text-brand-400 hover:text-brand-300">{item.trackingNumber}</a> : <span className="text-white/55">{item.trackingNumber}</span>],
        ["Status", (item) => <AdminStatus value={item.status} />],
        ["Aktuelna", (item) => <AdminStatus value={item.isCurrent} />],
      ]}
    />
  );
}

export function AdminAuditPage() {
  return (
    <DataPage<AdminAuditLog>
      title="Audit log"
      description="Trag administratorskih akcija iz backend audit sistema."
      load={async () => (await getAdminAuditLogs({ page: 1, pageSize: 100 })).auditLogs}
      columns={[
        ["Akcija", (item) => <><p className="font-bold text-white">{item.action}</p><p className="mt-1 text-xs text-white/35">{item.entityType}{item.entityId ? ` #${item.entityId}` : ""}</p></>],
        ["Admin", (item) => <span className="text-white/55">{item.actorEmail ?? `User #${item.actorUserId ?? "—"}`}</span>],
        ["IP", (item) => <span className="font-mono text-xs text-white/42">{item.ipAddress ?? "—"}</span>],
        ["Datum", (item) => <span className="text-white/42">{formatDate(item.createdAt)}</span>],
      ]}
    />
  );
}

type Column<T> = [string, (item: T) => ReactNode];

function DataPage<T>({ title, description, load, columns }: { title: string; description: string; load: () => Promise<T[]>; columns: Column<T>[] }) {
  const [items, setItems] = useState<T[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load().then(setItems).catch((e) => setError(adminErrorMessage(e))).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <AdminPageHeader title={title} description={description} />
      {error ? <AdminError message={error} /> : null}
      {loading ? <AdminLoading /> : null}
      {!loading && !error ? (
        <AdminPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.025] text-[10px] uppercase tracking-[0.16em] text-white/35">
                <tr>{columns.map(([label]) => <th key={label} className="px-5 py-4">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {items.map((item, index) => (
                  <tr key={index} className="transition hover:bg-white/[0.018]">
                    {columns.map(([label, render]) => <td key={label} className="px-5 py-4 align-middle">{render(item)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {items.length === 0 ? <p className="p-8 text-center text-sm text-white/40">Trenutno nema podataka.</p> : null}
        </AdminPanel>
      ) : null}
    </>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("sr-RS", { dateStyle: "short", timeStyle: "short" }).format(date);
}

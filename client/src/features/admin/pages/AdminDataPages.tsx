import { ScrollText, ShieldCheck, Truck, Users, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  adminErrorMessage,
  getAdminAuditLogs,
  getAdminShipments,
  getAdminUsers,
  type AdminAuditLog,
  type AdminShipment,
  type AdminUser,
} from "@/features/admin/admin.service";
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminPanelHeader, AdminStatus } from "@/features/admin/components/AdminUi";

export function AdminUsersPage() {
  return (
    <DataPage<AdminUser>
      eyebrow="ACCESS & ACCOUNTS"
      title="Korisnici"
      description="Pregled naloga, uloga, verifikacije i bezbednosnog statusa korisnika."
      icon={Users}
      load={async () => (await getAdminUsers({ page: 1, pageSize: 100 })).users}
      columns={[
        ["Korisnik", (item) => <><p className="font-black text-[var(--admin-text)]">{item.name} {item.lastname}</p><p className="mt-1 text-[11px] text-[var(--admin-muted)]">@{item.username} · {item.email}</p></>],
        ["Uloga", (item) => <AdminStatus value={item.role} />],
        ["Nalog", (item) => <AdminStatus value={item.isActive} />],
        ["Email", (item) => <AdminStatus value={item.emailVerifiedAt ? "verified" : "unverified"} />],
        ["MFA", (item) => <span className={`text-xs font-bold ${item.mfaEnabled ? "text-emerald-700 dark:text-emerald-300" : "text-[var(--admin-muted)]"}`}>{item.mfaEnabled ? "Uključen" : "Isključen"}</span>],
        ["Kreiran", (item) => <span className="text-xs text-[var(--admin-muted)]">{formatDate(item.createdAt)}</span>],
      ]}
    />
  );
}

export function AdminShipmentsPage() {
  return (
    <DataPage<AdminShipment>
      eyebrow="FULFILLMENT"
      title="Isporuke"
      description="Centralni pregled tracking brojeva i trenutnog statusa svih pošiljki."
      icon={Truck}
      load={async () => (await getAdminShipments({ page: 1, pageSize: 100 })).shipments}
      columns={[
        ["Porudžbina", (item) => <span className="font-mono text-[11px] font-bold text-[var(--admin-text)]">{shortRef(item.orderNumber)}</span>],
        ["Kurir", (item) => <><p className="font-bold text-[var(--admin-text)]">{item.carrier}</p><p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-[var(--admin-muted)]">{item.provider}</p></>],
        ["Tracking", (item) => item.trackingUrl ? <a href={item.trackingUrl} target="_blank" rel="noreferrer" className="font-mono text-xs font-bold text-brand-400 hover:text-brand-300">{item.trackingNumber}</a> : <span className="font-mono text-xs text-[var(--admin-soft)]">{item.trackingNumber}</span>],
        ["Status", (item) => <AdminStatus value={item.status} />],
        ["Aktuelna", (item) => <span className={`text-xs font-black ${item.isCurrent ? "text-emerald-700 dark:text-emerald-300" : "text-[var(--admin-muted)]"}`}>{item.isCurrent ? "Da" : "Ne"}</span>],
        ["Kreirana", (item) => <span className="text-xs text-[var(--admin-muted)]">{formatDate(item.createdAt)}</span>],
      ]}
    />
  );
}

export function AdminAuditPage() {
  return (
    <DataPage<AdminAuditLog>
      eyebrow="SECURITY"
      title="Audit log"
      description="Neizmenjiv operativni trag administratorskih akcija iz backend audit sistema."
      icon={ShieldCheck}
      load={async () => (await getAdminAuditLogs({ page: 1, pageSize: 100 })).auditLogs}
      columns={[
        ["Akcija", (item) => <><p className="font-black text-[var(--admin-text)]">{humanize(item.action)}</p><p className="mt-1 text-[10px] uppercase tracking-[0.1em] text-[var(--admin-muted)]">{item.entityType}{item.entityId ? ` · ${item.entityId}` : ""}</p></>],
        ["Administrator", (item) => <span className="text-xs font-bold text-[var(--admin-soft)]">{item.actorEmail ?? `User #${item.actorUserId ?? "—"}`}</span>],
        ["IP adresa", (item) => <span className="font-mono text-[11px] text-[var(--admin-muted)]">{item.ipAddress ?? "—"}</span>],
        ["Vreme", (item) => <span className="text-xs text-[var(--admin-muted)]">{formatDate(item.createdAt)}</span>],
      ]}
    />
  );
}

type Column<T> = [string, (item: T) => ReactNode];

function DataPage<T>({
  eyebrow,
  title,
  description,
  icon: Icon,
  load,
  columns,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  load: () => Promise<T[]>;
  columns: Column<T>[];
}) {
  const [items, setItems] = useState<T[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load().then(setItems).catch((e) => setError(adminErrorMessage(e))).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <AdminPageHeader eyebrow={eyebrow} title={title} description={description} />
      {error ? <AdminError message={error} /> : null}
      {loading ? <AdminLoading /> : null}
      {!loading && !error ? (
        <AdminPanel className="overflow-hidden">
          <AdminPanelHeader
            title={`${title} · ${items.length}`}
            description="Prikaz do 100 najnovijih zapisa iz administrativnog API-ja."
            action={<span className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[var(--admin-muted)]"><Icon size={15} /></span>}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[9px] font-black uppercase tracking-[0.14em] text-[var(--admin-muted)]">
                <tr>{columns.map(([label]) => <th key={label} className="px-5 py-3.5">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {items.map((item, index) => (
                  <tr key={index} className="transition hover:bg-[var(--admin-subtle)]">
                    {columns.map(([label, render]) => <td key={label} className="px-5 py-4 align-middle">{render(item)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {items.length === 0 ? (
            <div className="grid min-h-44 place-items-center p-8 text-center">
              <div><ScrollText className="mx-auto text-[var(--admin-faint)]" size={22} /><p className="mt-3 text-sm font-bold text-[var(--admin-muted)]">Trenutno nema podataka.</p></div>
            </div>
          ) : null}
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

function shortRef(value: string) {
  if (value.length <= 16) return value;
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function humanize(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

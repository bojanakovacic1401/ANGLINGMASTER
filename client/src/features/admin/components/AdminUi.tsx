import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const STATUS_LABELS: Record<string, string> = {
  active: "Aktivno",
  inactive: "Neaktivno",
  verified: "Verifikovan",
  unverified: "Nije verifikovan",
  pending: "Na čekanju",
  confirmed: "Potvrđeno",
  processing: "U obradi",
  shipped: "Poslato",
  delivered: "Isporučeno",
  cancelled: "Otkazano",
  unpaid: "Neplaćeno",
  paid: "Plaćeno",
  partially_refunded: "Delimično refundirano",
  refunded: "Refundirano",
  succeeded: "Uspešno",
  success: "Uspešno",
  failed: "Greška",
  created: "Kreirano",
  label_created: "Pripremljeno",
  in_transit: "U transportu",
  out_for_delivery: "Na dostavi",
  returned: "Vraćeno",
  exception: "Problem",
  manual: "Ručno",
  local: "Lokalno",
  delivery: "Dostava",
  cash: "Pouzećem",
};

export function AdminPageHeader({
  eyebrow = "ADMIN WORKSPACE",
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="av-page-header mb-7 border-b border-[var(--admin-border)] pb-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-brand-400/90">{eyebrow}</p>
          <h1 className="mt-2 text-[2rem] font-black tracking-[-0.035em] text-[var(--admin-text)] sm:text-[2.4rem]">{title}</h1>
          {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--admin-soft)]">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function AdminPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`av-panel rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-[var(--admin-shadow)] ${className}`}>
      {children}
    </section>
  );
}

export function AdminPanelHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="av-panel-heading flex flex-col gap-3 border-b border-[var(--admin-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {eyebrow ? <p className="text-[9px] font-black uppercase tracking-[0.24em] text-brand-400/80">{eyebrow}</p> : null}
        <h2 className="mt-0.5 text-sm font-black tracking-[-0.01em] text-[var(--admin-text)]">{title}</h2>
        {description ? <p className="mt-1 text-xs leading-5 text-[var(--admin-muted)]">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function AdminStatus({ value }: { value: string | boolean }) {
  const raw = typeof value === "boolean" ? (value ? "active" : "inactive") : String(value);
  const normalized = raw.toLowerCase();
  const label = STATUS_LABELS[normalized] ?? raw.replace(/_/g, " ");

  const positive = ["active", "verified", "paid", "completed", "delivered", "succeeded", "success"].includes(normalized);
  const warning = ["pending", "confirmed", "processing", "created", "label_created", "in_transit", "out_for_delivery", "unpaid"].includes(normalized);
  const negative = ["inactive", "failed", "cancelled", "exception", "returned", "refunded", "partially_refunded"].includes(normalized);

  const classes = positive
    ? "border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-300"
    : negative
      ? "border-rose-500/20 bg-rose-500/[0.08] text-rose-700 dark:text-rose-300"
      : warning
        ? "border-amber-500/20 bg-amber-500/[0.08] text-amber-700 dark:text-amber-200"
        : "border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[var(--admin-soft)]";

  return (
    <span className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.09em] ${classes}`}>
      {label}
    </span>
  );
}

export function AdminError({ message }: { message: string }) {
  return (
    <div role="alert" className="mb-5 rounded-lg border border-rose-500/20 bg-rose-500/[0.08] px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
      {message}
    </div>
  );
}

export function AdminLoading() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-[240px] place-items-center rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)]">
      <div className="text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[var(--admin-border)] border-t-brand-500" />
        <p className="mt-3 text-xs font-semibold text-[var(--admin-muted)]">Učitavanje podataka...</p>
      </div>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  accent = "neutral",
}: {
  label: string;
  value: string | number;
  note?: string;
  icon?: LucideIcon;
  accent?: "neutral" | "brand" | "positive" | "warning";
}) {
  const iconTone = accent === "brand"
    ? "border-brand-500/20 bg-brand-500/10 text-brand-400"
    : accent === "positive"
      ? "border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-300"
      : accent === "warning"
        ? "border-amber-500/20 bg-amber-500/[0.08] text-amber-700 dark:text-amber-200"
        : "border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[var(--admin-soft)]";

  return (
    <div className={`av-metric av-metric--${accent} relative overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 shadow-[var(--admin-shadow)]`}>
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--admin-muted)]">{label}</p>
          <p className="av-metric-value mt-3 text-[1.9rem] font-black tracking-[-0.035em] text-[var(--admin-text)]">{value}</p>
          {note ? <p className="mt-1.5 text-xs leading-5 text-[var(--admin-muted)]">{note}</p> : null}
        </div>
        {Icon ? <span className={`av-metric-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border ${iconTone}`}><Icon size={18} /></span> : null}
      </div>
    </div>
  );
}

export function AdminTableShell({ children, empty }: { children: ReactNode; empty?: ReactNode }) {
  return (
    <AdminPanel className="overflow-hidden">
      {children}
      {empty}
    </AdminPanel>
  );
}

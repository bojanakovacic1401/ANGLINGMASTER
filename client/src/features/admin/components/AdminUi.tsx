import type { ReactNode } from "react";

export function AdminPageHeader({ eyebrow = "ADMIN", title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-brand-500">{eyebrow}</p>
        <h1 className="font-brand mt-2 text-4xl leading-none text-white sm:text-5xl">{title}</h1>
        {description ? <p className="mt-3 max-w-3xl text-sm leading-6 text-white/48">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-white/10 bg-[#0f1519] ${className}`}>{children}</section>;
}

export function AdminStatus({ value }: { value: string | boolean }) {
  const text = typeof value === "boolean" ? (value ? "Aktivno" : "Neaktivno") : value;
  const normalized = String(text).toLowerCase();
  const positive = ["active", "aktivno", "paid", "completed", "delivered", "processing", "in_stock", "success", "succeeded"].some((token) => normalized.includes(token));
  const warning = ["pending", "low", "created", "unverified", "processing"].some((token) => normalized.includes(token));
  const negative = ["inactive", "neaktivno", "failed", "cancel", "out_of_stock", "exception", "refunded"].some((token) => normalized.includes(token));
  const classes = positive
    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
    : negative
      ? "border-rose-500/20 bg-rose-500/10 text-rose-400"
      : warning
        ? "border-amber-500/20 bg-amber-500/10 text-amber-300"
        : "border-white/10 bg-white/[0.04] text-white/60";

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] ${classes}`}>{text}</span>;
}

export function AdminError({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-5 py-4 text-sm text-rose-300">
      {message}
    </div>
  );
}

export function AdminLoading() {
  return (
    <div className="grid min-h-[220px] place-items-center">
      <div className="text-center">
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-white/10 border-t-brand-500" />
        <p className="mt-3 text-xs text-white/42">Učitavanje podataka...</p>
      </div>
    </div>
  );
}

export function MetricCard({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#11181d] p-5">
      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/38">{label}</p>
      <p className="mt-3 text-3xl font-black tracking-tight text-white">{value}</p>
      {note ? <p className="mt-2 text-xs leading-5 text-white/38">{note}</p> : null}
    </div>
  );
}

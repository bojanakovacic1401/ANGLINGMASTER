import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

type CategoryCardProps = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

export function CategoryCard({ title, description, href, icon: Icon }: CategoryCardProps) {
  return (
    <Link
      to={href}
      className="group relative min-h-[260px] overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark"
    >
      <div className="category-card-glow" aria-hidden="true" />
      <div className="relative flex h-full flex-col">
        <div className="mb-auto flex items-start justify-between gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] text-brand-500">
            <Icon size={23} strokeWidth={1.8} />
          </span>
          <ArrowUpRight
            size={20}
            className="text-[var(--text-muted)] transition duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-brand-500"
          />
        </div>

        <div className="mt-12">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.24em] text-brand-500">Kategorija</p>
          <h3 className="text-xl font-extrabold tracking-tight text-[var(--text)]">{title}</h3>
          <p className="mt-2 max-w-[30ch] text-sm leading-6 text-[var(--text-muted)]">{description}</p>
        </div>
      </div>
    </Link>
  );
}

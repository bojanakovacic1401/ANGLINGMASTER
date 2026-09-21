import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumbs({ items, className = "" }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted)]">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-2">
              {item.href && !isLast ? (
                <Link to={item.href} className="transition hover:text-brand-500">
                  {item.label}
                </Link>
              ) : (
                <span className={isLast ? "text-[var(--text)]" : ""}>{item.label}</span>
              )}
              {!isLast ? <ChevronRight size={14} className="opacity-60" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

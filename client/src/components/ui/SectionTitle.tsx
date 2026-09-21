import type { ReactNode } from "react";
import { clsx } from "clsx";

type SectionTitleProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function SectionTitle({ eyebrow, title, description, action, className }: SectionTitleProps) {
  return (
    <div className={clsx("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div>
        {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.28em] text-brand-500">{eyebrow}</p>}
        <h2 className="font-brand text-3xl font-black italic leading-none sm:text-4xl">{title}</h2>
        {description && <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-muted)]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

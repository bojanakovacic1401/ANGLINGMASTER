import type { HTMLAttributes } from "react";
import { clsx } from "clsx";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: "brand" | "success" | "neutral" | "danger";
};

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={clsx(
        "inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-semibold",
        variant === "brand" && "bg-brand-500/[0.12] text-brand-500",
        variant === "success" && "bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-400",
        variant === "neutral" && "bg-[var(--surface-2)] text-[var(--text-muted)]",
        variant === "danger" && "bg-red-500/[0.12] text-red-600 dark:text-red-400",
        className,
      )}
      {...props}
    />
  );
}

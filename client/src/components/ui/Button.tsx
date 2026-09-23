import type { ButtonHTMLAttributes } from "react";
import { clsx } from "clsx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
};

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        `am-button am-button-${variant} inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`,
        variant === "primary" && "brand-action-glow bg-brand-500 text-white hover:bg-brand-600",
        variant === "secondary" && "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-brand-500",
        variant === "ghost" && "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]",
        className,
      )}
      {...props}
    />
  );
}

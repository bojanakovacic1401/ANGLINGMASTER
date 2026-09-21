import type { InputHTMLAttributes, ReactNode } from "react";
import { clsx } from "clsx";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  icon?: ReactNode;
};

export function Input({ label, error, icon, className, id, required, ...props }: InputProps) {
  const inputId = id ?? props.name;

  return (
    <label className="block" htmlFor={inputId}>
      {label && (
        <span className="mb-2 block text-sm font-semibold text-[var(--text)]">
          {label} {required && <span className="text-brand-500">*</span>}
        </span>
      )}
      <span
        className={clsx(
          "flex h-11 items-center gap-2 rounded-lg border bg-[var(--surface)] px-3 transition focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/10",
          error ? "border-red-500" : "border-[var(--border)]",
          className,
        )}
      >
        {icon && <span className="shrink-0 text-[var(--text-muted)]">{icon}</span>}
        <input
          id={inputId}
          required={required}
          className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
          {...props}
        />
      </span>
      {error && <span className="mt-1.5 block text-xs text-red-500">{error}</span>}
    </label>
  );
}

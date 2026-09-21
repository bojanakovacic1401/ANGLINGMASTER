import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { clsx } from "clsx";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  error?: string;
};

export function Select({ label, error, className, id, required, children, ...props }: SelectProps) {
  const selectId = id ?? props.name;

  return (
    <label className="block" htmlFor={selectId}>
      {label && (
        <span className="mb-2 block text-sm font-semibold text-[var(--text)]">
          {label} {required && <span className="text-brand-500">*</span>}
        </span>
      )}
      <span
        className={clsx(
          "relative flex h-11 items-center rounded-lg border bg-[var(--surface)] transition focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/10",
          error ? "border-red-500" : "border-[var(--border)]",
          className,
        )}
      >
        <select
          id={selectId}
          required={required}
          className="h-full w-full appearance-none bg-transparent px-3 pr-10 text-sm text-[var(--text)] outline-none"
          {...props}
        >
          {children}
        </select>
        <ChevronDown size={17} className="pointer-events-none absolute right-3 text-[var(--text-muted)]" />
      </span>
      {error && <span className="mt-1.5 block text-xs text-red-500">{error}</span>}
    </label>
  );
}

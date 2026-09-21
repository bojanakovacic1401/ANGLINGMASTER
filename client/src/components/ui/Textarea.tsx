import type { TextareaHTMLAttributes } from "react";
import { clsx } from "clsx";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
};

export function Textarea({ label, error, className, id, required, ...props }: TextareaProps) {
  const textareaId = id ?? props.name;

  return (
    <label className="block" htmlFor={textareaId}>
      {label && (
        <span className="mb-2 block text-sm font-semibold text-[var(--text)]">
          {label} {required && <span className="text-brand-500">*</span>}
        </span>
      )}
      <textarea
        id={textareaId}
        required={required}
        className={clsx(
          "min-h-28 w-full resize-y rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10",
          error ? "border-red-500" : "border-[var(--border)]",
          className,
        )}
        {...props}
      />
      {error && <span className="mt-1.5 block text-xs text-red-500">{error}</span>}
    </label>
  );
}

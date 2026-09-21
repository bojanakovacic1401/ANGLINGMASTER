import type { InputHTMLAttributes, ReactNode } from "react";
import { clsx } from "clsx";

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
};

export function Checkbox({ label, className, ...props }: CheckboxProps) {
  return (
    <label className={clsx("inline-flex cursor-pointer items-start gap-2.5 text-sm text-[var(--text)]", className)}>
      <input type="checkbox" className="peer sr-only" {...props} />
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] transition peer-checked:border-brand-500 peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/30 after:hidden after:h-2 after:w-1 after:rotate-45 after:border-b-2 after:border-r-2 after:border-white after:content-[''] peer-checked:after:block" />
      <span>{label}</span>
    </label>
  );
}

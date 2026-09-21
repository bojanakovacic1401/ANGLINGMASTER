import type { ReactNode } from "react";

export function CheckoutChoice({
  checked,
  onChange,
  icon,
  title,
  description,
  trailing,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  icon?: ReactNode;
  title: string;
  description?: string;
  trailing?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`checkout-choice ${checked ? "is-selected" : ""}`}
      aria-pressed={checked}
    >
      <span className="checkout-radio-dot" aria-hidden="true"><span /></span>
      {icon ? <span className="checkout-choice-icon">{icon}</span> : null}
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-bold text-[var(--text)]">{title}</span>
        {description ? <span className="mt-0.5 block text-xs leading-5 text-[var(--text-muted)]">{description}</span> : null}
        {children}
      </span>
      {trailing ? <span className="ml-auto shrink-0 text-right">{trailing}</span> : null}
    </button>
  );
}

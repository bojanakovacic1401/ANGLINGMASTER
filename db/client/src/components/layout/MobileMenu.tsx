import { Search, X } from "lucide-react";
import { NavLink } from "react-router-dom";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const navItems = [
  ["/", "Početna"],
  ["/proizvodi", "Proizvodi"],
  ["/kategorije", "Kategorije"],
  ["/o-nama", "O nama"],
  ["/kontakt", "Kontakt"],
] as const;

type MobileMenuProps = {
  open: boolean;
  onClose: () => void;
};

export function MobileMenu({ open, onClose }: MobileMenuProps) {
  return (
    <div
      className={`fixed inset-0 z-[70] lg:hidden ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="Zatvori meni"
        onClick={onClose}
        className={`absolute inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`}
      />

      <aside
        className={`absolute right-0 top-0 flex h-full w-[min(88vw,380px)] flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex h-[70px] items-center justify-between border-b border-[var(--border)] px-5">
          <span className="font-brand text-2xl font-black italic">Meni</span>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Zatvori meni">
            <X size={22} />
          </button>
        </div>

        <div className="border-b border-[var(--border)] p-5">
          <label className="flex h-11 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 focus-within:border-brand-500">
            <Search size={18} className="shrink-0 text-[var(--text-muted)]" />
            <input
              type="search"
              placeholder="Pretraži proizvode..."
              className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
            />
          </label>
        </div>

        <nav className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
          {navItems.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={onClose}
              className={({ isActive }) =>
                `flex min-h-12 items-center rounded-xl px-4 text-[15px] font-semibold transition ${
                  isActive
                    ? "bg-brand-500/10 text-brand-500"
                    : "text-[var(--text)] hover:bg-[var(--surface-2)] hover:text-brand-500"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center justify-between border-t border-[var(--border)] p-5">
          <span className="text-sm font-medium text-[var(--text-muted)]">Izgled sajta</span>
          <ThemeToggle />
        </div>
      </aside>
    </div>
  );
}

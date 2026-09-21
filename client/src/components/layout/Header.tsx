import { Menu, Search, ShoppingCart, UserRound } from "lucide-react";
import { NavLink } from "react-router-dom";
import logo from "@/assets/logos/angling-master-logo.png";
import { Container } from "./Container";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const navItems = [
  ["/", "Početna"],
  ["/proizvodi", "Proizvodi"],
  ["/kategorije", "Kategorije"],
  ["/o-nama", "O nama"],
  ["/kontakt", "Kontakt"],
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[color:var(--surface-alpha)] backdrop-blur-xl">
      <Container className="flex h-[72px] items-center gap-5">
        <NavLink to="/" className="shrink-0" aria-label="Angling Master početna">
          <img src={logo} alt="Angling Master" className="h-8 w-auto object-contain" />
        </NavLink>

        <nav className="ml-auto hidden items-center gap-7 lg:flex">
          {navItems.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `text-sm font-medium transition ${isActive ? "text-brand-500" : "text-[var(--text)] hover:text-brand-500"}`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto hidden min-w-[250px] items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 xl:flex">
          <input
            type="search"
            placeholder="Pretraži proizvode..."
            className="w-full bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
          />
          <Search size={18} className="text-[var(--text-muted)]" />
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <NavLink to="/prijava" className="icon-button" aria-label="Nalog"><UserRound size={20} /></NavLink>
          <NavLink to="/korpa" className="icon-button relative" aria-label="Korpa">
            <ShoppingCart size={20} />
            <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">0</span>
          </NavLink>
          <button className="icon-button lg:hidden" aria-label="Otvori meni"><Menu size={21} /></button>
        </div>
      </Container>
    </header>
  );
}

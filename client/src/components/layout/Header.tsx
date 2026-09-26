import { Heart, Menu, Search, ShieldCheck, ShoppingCart, UserRound } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import logo from "@/assets/logos/angling-master-logo.png";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useAuthStore } from "@/features/auth/auth.store";
import { useWishlistStore } from "@/features/wishlist/wishlist.store";
import { useCartStore } from "@/features/cart/cart.store";
import { Container } from "./Container";
import { MobileMenu } from "./MobileMenu";
import "./site-header.css";

const navItems = [
  ["/", "Početna"],
  ["/proizvodi", "Proizvodi"],
  ["/o-nama", "O nama"],
  ["/kontakt", "Kontakt"],
] as const;

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const favoriteCount = useWishlistStore((state) => state.productIds.length);
  const cartCount = useCartStore((state) => state.items.reduce((sum, item) => sum + item.quantity, 0));

  useEffect(() => {
    setMobileOpen(false);
    setMobileSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = search.trim();
    setMobileSearchOpen(false);
    navigate(q ? `/proizvodi?q=${encodeURIComponent(q)}` : "/proizvodi");
  };

  return (
    <>
      <header className="site-header sticky top-0 z-50 border-b border-[var(--border)] bg-[color:var(--surface-alpha)] backdrop-blur-xl">
        <Container className="site-header-inner flex h-[68px] items-center gap-4 lg:h-[74px]">
          <NavLink to="/" className="shrink-0" aria-label="Angling Master početna">
            <img src={logo} alt="Angling Master" className="brand-logo h-[29px] w-auto sm:h-8" />
          </NavLink>

          <nav aria-label="Glavna navigacija" className="site-main-nav ml-auto hidden h-full items-center gap-7 lg:flex xl:gap-8">
            {navItems.map(([to, label]) => (
              <NavLink key={`${to}-${label}`} to={to} end={to === "/"} className={({ isActive }) => `relative flex h-full items-center text-[13px] font-semibold transition-colors xl:text-sm ${isActive ? "text-brand-500 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand-500" : "text-[var(--text)] hover:text-brand-500"}`}>
                {label}
              </NavLink>
            ))}
          </nav>

          <form role="search" aria-label="Pretraga proizvoda" onSubmit={submitSearch} className="site-header-search ml-auto hidden h-10 min-w-[220px] max-w-[270px] flex-1 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 shadow-sm transition focus-within:border-brand-500 xl:flex">
            <input type="search" aria-label="Pretraži proizvode" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretraži proizvode..." className="w-full bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]" />
            <button type="submit" aria-label="Pretraži" className="grid place-items-center"><Search size={18} className="shrink-0 text-[var(--text)]" /></button>
          </form>

          <div className="site-header-actions ml-auto flex items-center gap-0.5 lg:ml-1">
            <div className="auth-header-theme-toggle hidden md:block"><ThemeToggle /></div>
            {user?.role === "admin" ? (
              <NavLink
                to={user.mfaEnabled ? "/admin" : "/nalog/detalji?mfa=required"}
                className="hidden h-10 items-center gap-2 rounded-xl border border-brand-500/35 bg-brand-500/10 px-3 text-xs font-black text-brand-600 transition hover:bg-brand-500 hover:text-white md:inline-flex dark:text-brand-400"
                aria-label={user.mfaEnabled ? "Otvori admin panel" : "Podesi admin MFA"}
                title={user.mfaEnabled ? "Admin panel" : "Podesi admin MFA"}
              >
                <ShieldCheck size={17} />
                {user.mfaEnabled ? "Admin" : "Podesi admin"}
              </NavLink>
            ) : null}
            <button
              type="button"
              className="icon-button xl:hidden"
              aria-label="Pretraga"
              aria-expanded={mobileSearchOpen}
              title="Pretraga"
              onClick={() => {
                setMobileOpen(false);
                setMobileSearchOpen((open) => !open);
              }}
            >
              <Search size={21} strokeWidth={1.9} />
            </button>
            <NavLink to="/favoriti" className="icon-button relative" aria-label={`Favoriti (${favoriteCount})`} title="Favoriti">
              <Heart size={21} strokeWidth={1.9} />
              {favoriteCount > 0 && <span className="absolute right-0 top-0 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[var(--surface)]">{favoriteCount > 99 ? "99+" : favoriteCount}</span>}
            </NavLink>
            <NavLink to={user ? "/nalog" : "/prijava"} className="icon-button" aria-label="Nalog" title="Nalog"><UserRound size={21} strokeWidth={1.9} /></NavLink>
            <NavLink to="/korpa" className="icon-button relative" aria-label="Korpa" title="Korpa">
              <ShoppingCart size={22} strokeWidth={1.9} />
              <span className="absolute right-0 top-0 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[var(--surface)]">{cartCount}</span>
            </NavLink>
            <button
              type="button"
              className="icon-button lg:hidden"
              aria-label="Otvori meni"
              aria-expanded={mobileOpen}
              onClick={() => {
                setMobileSearchOpen(false);
                setMobileOpen(true);
              }}
            >
              <Menu size={22} />
            </button>
          </div>
        </Container>

        {mobileSearchOpen ? (
          <div className="mobile-header-search border-t border-[var(--border)] bg-[var(--surface)] xl:hidden">
            <Container className="py-2.5">
              <form role="search" aria-label="Pretraga proizvoda" onSubmit={submitSearch} className="flex h-11 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 shadow-sm focus-within:border-brand-500">
                <Search size={18} className="shrink-0 text-[var(--text-muted)]" />
                <input
                  type="search"
                  autoFocus
                  aria-label="Pretraži proizvode"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Pretraži proizvode..."
                  className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
                />
                <button type="submit" className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-brand-600">
                  Traži
                </button>
              </form>
            </Container>
          </div>
        ) : null}
      </header>
      <MobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </>
  );
}

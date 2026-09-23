import { Heart, Search, ShieldCheck, ShoppingCart, UserRound, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useAuthStore } from "@/features/auth/auth.store";
import { useWishlistStore } from "@/features/wishlist/wishlist.store";
import { useCartStore } from "@/features/cart/cart.store";

const navItems = [
  ["/", "Početna"],
  ["/proizvodi", "Proizvodi"],
  ["/o-nama", "O nama"],
  ["/kontakt", "Kontakt"],
] as const;

type MobileMenuProps = { open: boolean; onClose: () => void };

export function MobileMenu({ open, onClose }: MobileMenuProps) {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const favoriteCount = useWishlistStore((state) => state.productIds.length);
  const cartCount = useCartStore((state) => state.items.reduce((sum, item) => sum + item.quantity, 0));

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const q = search.trim();
    navigate(q ? `/proizvodi?q=${encodeURIComponent(q)}` : "/proizvodi");
    onClose();
  };

  return (
    <div className={`fixed inset-0 z-[70] lg:hidden ${open ? "pointer-events-auto" : "pointer-events-none"}`} aria-hidden={!open}>
      <button type="button" aria-label="Zatvori meni" onClick={onClose} className={`absolute inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} />
      <aside className={`absolute right-0 top-0 flex h-full w-[min(88vw,380px)] flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex h-[70px] items-center justify-between border-b border-[var(--border)] px-5"><span className="font-brand text-2xl">Meni</span><button type="button" onClick={onClose} className="icon-button" aria-label="Zatvori meni"><X size={22} /></button></div>
        <div className="border-b border-[var(--border)] p-5">
          <form onSubmit={submitSearch} className="flex h-11 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 focus-within:border-brand-500">
            <Search size={18} className="shrink-0 text-[var(--text-muted)]" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretraži proizvode..." className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]" />
          </form>
        </div>
        <nav className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
          {navItems.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} onClick={onClose} className={({ isActive }) => `flex min-h-12 items-center rounded-xl px-4 text-[15px] font-semibold transition ${isActive ? "bg-brand-500/10 text-brand-500" : "text-[var(--text)] hover:bg-[var(--surface-2)] hover:text-brand-500"}`}>{label}</NavLink>)}
          <div className="my-3 h-px bg-[var(--border)]" />
          {user?.role === "admin" ? (
            <NavLink to={user.mfaEnabled ? "/admin" : "/nalog/detalji?mfa=required"} onClick={onClose} className="flex min-h-12 items-center gap-3 rounded-xl bg-brand-500/10 px-4 text-[15px] font-black text-brand-600 transition hover:bg-brand-500 hover:text-white dark:text-brand-400"><ShieldCheck size={19} /> {user.mfaEnabled ? "Admin panel" : "Podesi admin MFA"}</NavLink>
          ) : null}
          <NavLink to="/favoriti" onClick={onClose} className="flex min-h-12 items-center gap-3 rounded-xl px-4 text-[15px] font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)] hover:text-brand-500"><Heart size={19} /> Favoriti<span className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-brand-500 px-1.5 text-[11px] font-bold text-white">{favoriteCount}</span></NavLink>
          <NavLink to={user ? "/nalog" : "/prijava"} onClick={onClose} className="flex min-h-12 items-center gap-3 rounded-xl px-4 text-[15px] font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)] hover:text-brand-500"><UserRound size={19} /> Nalog</NavLink>
          <NavLink to="/korpa" onClick={onClose} className="flex min-h-12 items-center gap-3 rounded-xl px-4 text-[15px] font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)] hover:text-brand-500"><ShoppingCart size={19} /> Korpa<span className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-brand-500 px-1.5 text-[11px] font-bold text-white">{cartCount}</span></NavLink>
        </nav>
        <div className="flex items-center justify-between border-t border-[var(--border)] p-5"><span className="text-sm font-medium text-[var(--text-muted)]">Izgled sajta</span><ThemeToggle /></div>
      </aside>
    </div>
  );
}

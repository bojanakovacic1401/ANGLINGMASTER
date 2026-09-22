import {
  Boxes,
  ClipboardList,
  Gauge,
  LogOut,
  Menu,
  PackageSearch,
  ReceiptText,
  ShieldCheck,
  Store,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { logout } from "@/features/auth/auth.service";
import { useAuthStore } from "@/features/auth/auth.store";

const navigation = [
  { to: "/admin", label: "Dashboard", icon: Gauge, end: true },
  { to: "/admin/proizvodi", label: "Proizvodi", icon: Boxes, end: false },
  { to: "/admin/porudzbine", label: "Porudžbine", icon: ClipboardList, end: false },
  { to: "/admin/korisnici", label: "Korisnici", icon: Users, end: false },
  { to: "/admin/placanja", label: "Plaćanja", icon: ReceiptText, end: false },
  { to: "/admin/isporuke", label: "Isporuke", icon: Truck, end: false },
  { to: "/admin/audit", label: "Audit log", icon: ShieldCheck, end: false },
] as const;

export function AdminLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      setUser(null);
      navigate("/prijava");
    }
  }

  return (
    <div className="min-h-screen bg-[#090d10] text-[#f6f7f8]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[270px] flex-none border-r border-white/10 bg-[#0d1216] lg:flex lg:flex-col">
          <AdminSidebar onNavigate={() => undefined} onLogout={handleLogout} />
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 flex h-[72px] items-center justify-between border-b border-white/10 bg-[#0a0e11]/92 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white lg:hidden"
                aria-label="Otvori admin meni"
              >
                <Menu size={19} />
              </button>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.28em] text-brand-500">Angling Master</p>
                <p className="text-sm font-black text-white sm:text-base">Administracija prodavnice</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link to="/" className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-white/80 transition hover:border-brand-500 hover:text-brand-500 sm:hidden">
                <Store size={15} /> Radnja
              </Link>
              <Link to="/" className="hidden rounded-xl border border-white/10 px-4 py-2 text-xs font-bold text-white/70 transition hover:border-brand-500 hover:text-brand-500 sm:inline-flex">
                Otvori prodavnicu
              </Link>
              <div className="hidden text-right sm:block">
                <p className="text-xs font-bold text-white">{user?.name} {user?.lastname}</p>
                <p className="text-[10px] text-white/45">{user?.email}</p>
              </div>
            </div>
          </header>

          <main className="px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
            <Outlet />
          </main>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/65" onClick={() => setMobileOpen(false)} aria-label="Zatvori meni" />
          <aside className="absolute inset-y-0 left-0 w-[min(88vw,300px)] border-r border-white/10 bg-[#0d1216] shadow-2xl">
            <button type="button" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-xl border border-white/10" onClick={() => setMobileOpen(false)} aria-label="Zatvori meni">
              <X size={18} />
            </button>
            <AdminSidebar onNavigate={() => setMobileOpen(false)} onLogout={handleLogout} />
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function AdminSidebar({ onNavigate, onLogout }: { onNavigate: () => void; onLogout: () => void }) {
  return (
    <>
      <div className="flex h-[72px] items-center gap-3 border-b border-white/10 px-5">
        <span className="grid h-10 w-10 place-items-center rounded-xl border border-brand-500/35 bg-brand-500/10 text-brand-500">
          <PackageSearch size={20} />
        </span>
        <div>
          <p className="font-brand text-xl leading-none text-white">Angling Master</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.22em] text-white/40">Admin panel</p>
        </div>
      </div>

      <div className="border-b border-white/10 px-3 py-3 lg:hidden">
        <Link to="/" onClick={onNavigate} className="flex h-11 items-center gap-3 rounded-xl border border-white/10 px-3 text-sm font-bold text-white/80 transition hover:border-brand-500 hover:text-brand-500">
          <Store size={18} /> Nazad u radnju
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold transition ${
                isActive ? "bg-brand-500 text-white" : "text-white/58 hover:bg-white/[0.05] hover:text-white"
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button type="button" onClick={onLogout} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-bold text-white/58 transition hover:bg-white/[0.05] hover:text-brand-500">
          <LogOut size={18} />
          Odjavi se
        </button>
      </div>
    </>
  );
}

import {
  Bell,
  Boxes,
  ChevronRight,
  ClipboardList,
  Gauge,
  LogOut,
  Menu,
  Moon,
  PackageSearch,
  ShieldCheck,
  Store,
  Sun,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { logout } from "@/features/auth/auth.service";
import { useAuthStore } from "@/features/auth/auth.store";
import { getAdminOrders } from "@/features/admin/admin.service";
import { useTheme } from "@/hooks/useTheme";

const navigation = [
  { to: "/admin", label: "Pregled", icon: Gauge, end: true, group: "Glavno" },
  { to: "/admin/porudzbine", label: "Porudžbine", icon: ClipboardList, end: false, group: "Prodaja" },
  { to: "/admin/proizvodi", label: "Proizvodi", icon: Boxes, end: false, group: "Prodaja" },
  { to: "/admin/isporuke", label: "Isporuke", icon: Truck, end: false, group: "Operacije" },
  { to: "/admin/korisnici", label: "Korisnici", icon: Users, end: false, group: "Operacije" },
  { to: "/admin/audit", label: "Audit log", icon: ShieldCheck, end: false, group: "Sistem" },
] as const;

const pageNames: Record<string, string> = {
  "/admin": "Pregled",
  "/admin/porudzbine": "Porudžbine",
  "/admin/proizvodi": "Proizvodi",
  "/admin/isporuke": "Isporuke",
  "/admin/korisnici": "Korisnici",
  "/admin/audit": "Audit log",
};

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const latestOrderIdRef = useRef<number | null>(null);
  const { theme, toggleTheme } = useTheme();

  const currentPage = useMemo(() => {
    const matched = Object.entries(pageNames).find(([path]) => path !== "/admin" && location.pathname.startsWith(path));
    return matched?.[1] ?? pageNames[location.pathname] ?? "Administracija";
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await getAdminOrders({ page: 1, pageSize: 20 });
        if (cancelled || response.orders.length === 0) return;

        const latestId = Math.max(...response.orders.map((order) => order.id));
        if (latestOrderIdRef.current === null) {
          latestOrderIdRef.current = latestId;
          return;
        }

        if (latestId > latestOrderIdRef.current) {
          const newlyArrived = response.orders.filter((order) => order.id > (latestOrderIdRef.current ?? 0));
          setNewOrderCount((current) => current + newlyArrived.length);
          setOrderNotice(newlyArrived[0]?.orderNumber ?? "Nova porudžbina");
          latestOrderIdRef.current = latestId;
        }
      } catch {
        // Operativne greške se prikazuju unutar konkretnih admin stranica.
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  function clearOrderAlerts() {
    setNewOrderCount(0);
    setOrderNotice(null);
  }

  async function handleLogout() {
    try {
      await logout();
    } finally {
      setUser(null);
      navigate("/prijava");
    }
  }

  const initials = `${user?.name?.[0] ?? "A"}${user?.lastname?.[0] ?? "M"}`.toUpperCase();

  return (
    <div className="admin-shell min-h-screen bg-[var(--admin-bg)] text-[var(--admin-text)]">
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage: "radial-gradient(circle at 70% -10%, var(--admin-grid-glow), transparent 32%), linear-gradient(var(--admin-grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--admin-grid-line) 1px, transparent 1px)",
          backgroundSize: "auto, 36px 36px, 36px 36px",
        }}
      />

      <div className="relative flex min-h-screen">
        <aside className="hidden w-[258px] flex-none border-r border-[var(--admin-border)] bg-[var(--admin-sidebar)] lg:flex lg:flex-col">
          <AdminSidebar
            onNavigate={() => undefined}
            onLogout={handleLogout}
            orderAlertCount={newOrderCount}
            onOrdersOpen={clearOrderAlerts}
          />
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 h-16 border-b border-[var(--admin-border)] bg-[var(--admin-header)] backdrop-blur-xl">
            <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-3)] text-[var(--admin-soft)] lg:hidden"
                  aria-label="Otvori admin meni"
                >
                  <Menu size={18} />
                </button>
                <div className="hidden items-center gap-2 text-xs text-[var(--admin-muted)] sm:flex">
                  <span>Admin</span>
                  <ChevronRight size={13} />
                  <span className="font-bold text-[var(--admin-text)]">{currentPage}</span>
                </div>
                <p className="truncate text-sm font-black text-[var(--admin-text)] sm:hidden">{currentPage}</p>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-3)] text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-500"
                  aria-label={theme === "dark" ? "Prebaci na svetli režim" : "Prebaci na tamni režim"}
                  title={theme === "dark" ? "Svetli režim" : "Tamni režim"}
                >
                  {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/admin/porudzbine")}
                  className="relative grid h-9 w-9 place-items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-3)] text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-400"
                  aria-label="Obaveštenja"
                >
                  <Bell size={16} />
                  {newOrderCount > 0 ? <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-brand-500 px-1 text-[9px] font-black leading-4 text-black">{Math.min(newOrderCount, 99)}</span> : null}
                </button>

                <Link
                  to="/"
                  className="hidden h-9 items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-3)] px-3 text-xs font-bold text-[var(--admin-soft)] transition hover:border-brand-500/40 hover:text-brand-400 sm:inline-flex"
                >
                  <Store size={14} /> Prodavnica
                </Link>

                <div className="ml-1 flex items-center gap-2.5 border-l border-[var(--admin-border)] pl-3">
                  <div className="grid h-9 w-9 place-items-center rounded-lg border border-brand-500/20 bg-brand-500/10 text-xs font-black text-brand-700 dark:text-brand-300">{initials}</div>
                  <div className="hidden max-w-[170px] leading-tight md:block">
                    <p className="truncate text-xs font-black text-[var(--admin-text)]">{user?.name} {user?.lastname}</p>
                    <p className="mt-0.5 truncate text-[10px] text-[var(--admin-muted)]">{user?.email}</p>
                  </div>
                </div>
              </div>
            </div>
          </header>

          <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8 2xl:px-10">
            <div className="mx-auto w-full max-w-[1580px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-label="Zatvori meni" />
          <aside className="absolute inset-y-0 left-0 w-[min(88vw,292px)] border-r border-[var(--admin-border)] bg-[var(--admin-sidebar)] shadow-2xl">
            <button type="button" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-3)] text-[var(--admin-muted)]" onClick={() => setMobileOpen(false)} aria-label="Zatvori meni">
              <X size={17} />
            </button>
            <AdminSidebar
              onNavigate={() => setMobileOpen(false)}
              onLogout={handleLogout}
              orderAlertCount={newOrderCount}
              onOrdersOpen={clearOrderAlerts}
            />
          </aside>
        </div>
      ) : null}

      {orderNotice ? (
        <div className="fixed right-4 top-20 z-[100] w-[min(92vw,390px)] overflow-hidden rounded-xl border border-brand-500/25 bg-[var(--admin-surface-3)] shadow-[0_24px_70px_rgba(0,0,0,.55)]">
          <div className="h-0.5 bg-brand-500" />
          <div className="flex items-start gap-3 p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-brand-500/20 bg-brand-500/10 text-brand-400"><Bell size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-brand-400">Nova porudžbina</p>
              <p className="mt-1 truncate text-sm font-black text-[var(--admin-text)]">{orderNotice}</p>
              <Link to="/admin/porudzbine" onClick={clearOrderAlerts} className="mt-3 inline-flex items-center gap-1 text-xs font-black text-[var(--admin-soft)] transition hover:text-brand-400">Otvori porudžbine <ChevronRight size={13} /></Link>
            </div>
            <button type="button" onClick={() => setOrderNotice(null)} className="grid h-7 w-7 place-items-center rounded-md text-[var(--admin-muted)] hover:bg-[var(--admin-subtle)] hover:text-[var(--admin-text)]" aria-label="Zatvori obaveštenje"><X size={13} /></button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AdminSidebar({
  onNavigate,
  onLogout,
  orderAlertCount,
  onOrdersOpen,
}: {
  onNavigate: () => void;
  onLogout: () => void;
  orderAlertCount: number;
  onOrdersOpen: () => void;
}) {
  const groups = ["Glavno", "Prodaja", "Operacije", "Sistem"] as const;

  return (
    <>
      <div className="flex h-16 items-center gap-3 border-b border-[var(--admin-border)] px-4">
        <span className="grid h-9 w-9 place-items-center rounded-lg border border-brand-500/25 bg-brand-500/10 text-brand-400">
          <PackageSearch size={18} />
        </span>
        <div className="min-w-0">
          <p className="font-brand truncate text-[1.05rem] leading-none text-[var(--admin-text)]">Angling Master</p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.24em] text-[var(--admin-muted)]">Control center</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {groups.map((group) => {
          const items = navigation.filter((item) => item.group === group);
          return (
            <div key={group} className="mb-5 last:mb-0">
              <p className="mb-2 px-2 text-[9px] font-black uppercase tracking-[0.22em] text-[var(--admin-faint)]">{group}</p>
              <div className="space-y-1">
                {items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => {
                      if (to === "/admin/porudzbine") onOrdersOpen();
                      onNavigate();
                    }}
                    className={({ isActive }) =>
                      `group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-bold transition ${
                        isActive
                          ? "bg-[var(--admin-subtle)] text-[var(--admin-text)]"
                          : "text-[var(--admin-muted)] hover:bg-[var(--admin-subtle)] hover:text-[var(--admin-text)]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? <span className="absolute left-0 top-2 h-6 w-0.5 rounded-full bg-brand-500" /> : null}
                        <Icon size={16} className={isActive ? "text-brand-400" : "text-[var(--admin-muted)] transition group-hover:text-[var(--admin-soft)]"} />
                        <span className="flex-1">{label}</span>
                        {to === "/admin/porudzbine" && orderAlertCount > 0 ? (
                          <span className="grid min-w-5 place-items-center rounded-md bg-brand-500 px-1.5 py-0.5 text-[9px] font-black text-black">{Math.min(orderAlertCount, 99)}</span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[var(--admin-border)] p-3">
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-emerald-400/10 bg-emerald-400/[0.035] px-3 py-2.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.7)]" />
          <div className="min-w-0">
            <p className="text-[10px] font-black text-[var(--admin-text)]">Admin servis aktivan</p>
            <p className="mt-0.5 text-[9px] text-[var(--admin-muted)]">Live sync porudžbina · 15s</p>
          </div>
        </div>
        <button type="button" onClick={onLogout} className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[13px] font-bold text-[var(--admin-muted)] transition hover:bg-rose-400/[0.06] hover:text-rose-300">
          <LogOut size={16} />
          Odjavi se
        </button>
      </div>
    </>
  );
}

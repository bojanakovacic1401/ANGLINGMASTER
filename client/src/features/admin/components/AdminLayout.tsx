import { Bell, Boxes, ChevronRight, ClipboardList, Gauge, LogOut, Menu, Moon, PackageSearch, ShieldCheck, Store, Sun, Truck, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { logout } from "@/features/auth/auth.service";
import { useAuthStore } from "@/features/auth/auth.store";
import { getAdminOrders } from "@/features/admin/admin.service";
import { useTheme } from "@/hooks/useTheme";
import "./admin-visual.css";

const navigation = [
  { to: "/admin", label: "Pregled", icon: Gauge, end: true, group: "Glavno" },
  { to: "/admin/porudzbine", label: "Porudžbine", icon: ClipboardList, end: false, group: "Prodaja" },
  { to: "/admin/veleprodaja", label: "B2B veleprodaja", icon: Store, end: false, group: "Prodaja" },
  { to: "/admin/proizvodi", label: "Proizvodi", icon: Boxes, end: false, group: "Prodaja" },
  { to: "/admin/isporuke", label: "Isporuke", icon: Truck, end: false, group: "Operacije" },
  { to: "/admin/korisnici", label: "Korisnici", icon: Users, end: false, group: "Operacije" },
  { to: "/admin/audit", label: "Audit log", icon: ShieldCheck, end: false, group: "Sistem" },
] as const;
type SyncState = "connecting" | "ready" | "paused" | "error";
const syncLabels: Record<SyncState, string> = { connecting: "Povezivanje…", ready: "Porudžbine sinhronizovane", paused: "Osvežavanje pauzirano", error: "Proveri vezu sa serverom" };

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore(state => state.user);
  const setUser = useAuthStore(state => state.setUser);
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [sync, setSync] = useState<SyncState>("connecting");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutInFlight = useRef(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const currentPage = useMemo(() => navigation.find(item => item.to !== "/admin" && location.pathname.startsWith(item.to))?.label ?? "Pregled", [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let latestOrderId: number | null = null;
    const controller = new AbortController();
    setNewOrderCount(0); setOrderNotice(null); setSync("connecting");
    const poll = async () => {
      if (document.visibilityState !== "visible") { if (!cancelled) setSync("paused"); return; }
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const response = await getAdminOrders({ page: 1, pageSize: 20 }, controller.signal);
        if (cancelled) return;
        setSync("ready");
        const latestId = Math.max(0, ...response.orders.map(order => order.id));
        if (latestOrderId === null) { latestOrderId = latestId; return; }
        if (latestId > latestOrderId) {
          const arrived = response.orders.filter(order => order.id > (latestOrderId ?? 0));
          setNewOrderCount(current => current + arrived.length);
          setOrderNotice(arrived[0]?.orderNumber ?? "Nova porudžbina");
          latestOrderId = latestId;
        }
      } catch { if (!cancelled) setSync("error"); }
      finally { inFlight = false; }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 15_000);
    const onVisibility = () => { void poll(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { cancelled = true; controller.abort(); window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [user?.id]);

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (!mobileOpen) { if (dialog.open) dialog.close(); return; }
    if (!dialog.open) dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => { document.body.style.overflow = previous; desktop.removeEventListener("change", closeOnDesktop); };
  }, [mobileOpen]);

  function clearOrderAlerts() { setNewOrderCount(0); setOrderNotice(null); }
  async function handleLogout() {
    if (logoutInFlight.current) return;
    logoutInFlight.current = true; setLoggingOut(true); setLogoutError("");
    try { await logout(); setUser(null); navigate("/prijava", { replace: true }); }
    catch { setLogoutError("Odjava nije uspela. Pokušaj ponovo."); }
    finally { logoutInFlight.current = false; setLoggingOut(false); }
  }
  const initials = `${user?.name?.[0] ?? "A"}${user?.lastname?.[0] ?? "M"}`.toUpperCase();
  const sidebarProps = { onLogout: handleLogout, loggingOut, logoutError, orderAlertCount: newOrderCount, onOrdersOpen: clearOrderAlerts, sync };

  return <div className="admin-shell admin-visual">
    <a className="av-skip" href="#admin-content">Preskoči na sadržaj</a>
    <aside className="av-sidebar"><AdminSidebar {...sidebarProps} onNavigate={() => undefined} /></aside>
    <div className="av-workspace">
      <header className="av-topbar"><div className="av-breadcrumb"><button ref={menuButton} type="button" className="av-icon-button av-menu-toggle" onClick={() => setMobileOpen(true)} aria-label="Otvori admin meni" aria-expanded={mobileOpen} aria-controls="admin-menu"><Menu size={20} /></button><span className="av-admin-label">Admin</span><ChevronRight size={14} className="av-admin-label" /><strong>{currentPage}</strong></div>
        <div className="av-topbar-actions"><button type="button" className="av-icon-button" onClick={toggleTheme} aria-label={theme === "dark" ? "Prebaci na svetli režim" : "Prebaci na tamni režim"}>{theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}</button><button type="button" className="av-icon-button av-bell" onClick={() => { clearOrderAlerts(); navigate("/admin/porudzbine"); }} aria-label={newOrderCount ? `Obaveštenja: ${newOrderCount} novih porudžbina` : "Obaveštenja"}><Bell size={19} />{newOrderCount > 0 && <span>{Math.min(newOrderCount,99)}</span>}</button><Link to="/" className="av-store-link"><Store size={17} />Prodavnica</Link><Link to="/nalog" className="av-account-link" aria-label="Moj nalog"><span className="av-avatar">{initials}</span><span><strong>{user?.name} {user?.lastname}</strong><small>Administrator</small></span></Link></div>
      </header>
      <main id="admin-content" className="av-content"><div className="av-content-inner"><Outlet /></div></main>
    </div>
    <dialog id="admin-menu" className="av-drawer" ref={drawer} aria-label="Admin navigacija" onClose={() => { setMobileOpen(false); menuButton.current?.focus(); }} onCancel={() => setMobileOpen(false)} onClick={event => { if (event.target === event.currentTarget) { const box = event.currentTarget.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) setMobileOpen(false); } }}><button className="av-icon-button av-drawer-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Zatvori meni"><X size={19} /></button><AdminSidebar {...sidebarProps} onNavigate={() => setMobileOpen(false)} /></dialog>
    {orderNotice && <div className="av-order-notice" role="status"><span className="av-notice-icon"><Bell size={23} /></span><div><p>Nova porudžbina</p><strong>{orderNotice}</strong><Link to="/admin/porudzbine" onClick={clearOrderAlerts}>Otvori porudžbine <ChevronRight size={15} /></Link></div><button type="button" className="av-icon-button" onClick={() => setOrderNotice(null)} aria-label="Zatvori obaveštenje"><X size={17} /></button></div>}
  </div>;
}

function AdminSidebar({ onNavigate, onLogout, loggingOut, logoutError, orderAlertCount, onOrdersOpen, sync }: { onNavigate: () => void; onLogout: () => void; loggingOut: boolean; logoutError: string; orderAlertCount: number; onOrdersOpen: () => void; sync: SyncState }) {
  return <div className="av-sidebar-inner"><Link to="/admin" className="av-brand" onClick={onNavigate}><span><PackageSearch size={23} /></span><span><strong>Angling Master</strong><small>ADMIN CONTROL CENTER</small></span></Link><nav aria-label="Administracija" className="av-navigation">{(["Glavno","Prodaja","Operacije","Sistem"] as const).map(group=><div className="av-nav-group" key={group}><p>{group}</p>{navigation.filter(item=>item.group===group).map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} onClick={()=>{if(to==="/admin/porudzbine")onOrdersOpen();onNavigate();}} className={({isActive})=>`av-nav-link ${isActive?"is-active":""}`}><Icon size={20} /><span>{label}</span>{to==="/admin/porudzbine"&&orderAlertCount>0&&<b>{Math.min(orderAlertCount,99)}</b>}<ChevronRight size={14} className="av-nav-arrow" /></NavLink>)}</div>)}</nav><div className="av-sidebar-footer"><div className={`av-sync av-sync--${sync}`} role="status"><span aria-hidden="true" /><div><strong>{syncLabels[sync]}</strong><small>{sync==="ready"?"Provera novih porudžbina na 15s":sync==="paused"?"Nastavlja se kada otvoriš ovaj tab":"Automatska provera porudžbina"}</small></div></div><button type="button" onClick={onLogout} disabled={loggingOut} className="av-logout"><LogOut size={18} />{loggingOut?"Odjavljivanje…":"Odjavi se"}</button>{logoutError&&<p className="av-logout-error" role="alert">{logoutError}</p>}<p className="av-sidebar-caption">Od ribolovaca. Za ribolovce.</p></div></div>;
}

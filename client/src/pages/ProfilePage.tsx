import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, CheckCheck, Clock3, Crown, Heart, LogOut, Mail, PackageCheck, PackageSearch, RefreshCw, Settings, ShieldCheck, ShoppingCart, Truck, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { logout, type AuthUser } from "@/features/auth/auth.service";
import { getProfile } from "@/features/auth/account.service";
import { useAuthStore } from "@/features/auth/auth.store";
import { getMyOrders, type OrderRecord, type UserOrderSummary } from "@/features/cart/order.service";
import { useWishlistStore } from "@/features/wishlist/wishlist.store";
import "@/features/account/account-dashboard.css";

type Overview = {
  accountId: number;
  profile?: AuthUser;
  orders?: OrderRecord[];
  summary?: UserOrderSummary;
  profileError?: boolean;
  ordersError?: boolean;
  loading: boolean;
};

const statusLabels: Record<string, string> = {
  pending: "Na čekanju", confirmed: "Potvrđena", processing: "U obradi",
  shipped: "Poslata", delivered: "Isporučena", cancelled: "Otkazana",
};
function displayDate(value?: string | null, long = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("sr-Latn-RS", long
    ? { day: "numeric", month: "long", year: "numeric" }
    : { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore(state => state.user);
  const setUser = useAuthStore(state => state.setUser);
  const wishlistCount = useWishlistStore(state => state.productIds.length);
  const wishlistStatus = useWishlistStore(state => state.status);
  const wishlistAccountId = useWishlistStore(state => state.accountId);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const logoutInFlight = useRef(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) { setOverview(null); return; }
    const controller = new AbortController();
    let active = true;
    setOverview({ accountId: userId, loading: true });
    void Promise.allSettled([
      getProfile(controller.signal).then(profile => {
        if (profile.id !== userId) throw new Error("Account changed");
        return profile;
      }),
      getMyOrders(1, 4, controller.signal).then(result => {
        if ((result.accountId !== undefined && result.accountId !== userId) || result.orders.some(order => order.userId !== userId)) throw new Error("Account changed");
        return result;
      }),
    ]).then(([profile, orders]) => {
      if (!active || controller.signal.aborted) return;
      setOverview({
        accountId: userId,
        loading: false,
        ...(profile.status === "fulfilled" ? { profile: profile.value } : { profileError: true }),
        ...(orders.status === "fulfilled"
          ? { orders: orders.value.orders, summary: orders.value.summary }
          : { ordersError: true }),
      });
    });
    return () => { active = false; controller.abort(); };
  }, [userId, attempt]);

  async function handleLogout() {
    if (logoutInFlight.current) return;
    logoutInFlight.current = true;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      setUser(null);
      navigate("/", { replace: true });
    } catch {
      setLogoutError("Odjava nije uspela. Proveri vezu i pokušaj ponovo.");
    } finally {
      logoutInFlight.current = false;
      setLoggingOut(false);
    }
  }

  const data = overview?.accountId === userId ? overview : null;
  const profile = data?.profile ?? user;
  const loading = !data || data.loading;
  const favoritesReady = wishlistStatus === "ready" && wishlistAccountId === userId;
  const isAdmin = profile?.role === "admin";
  const roleLabel = isAdmin ? "Administrator" : "Ribolovac";

  if (!profile) return (
    <section className="account-dashboard account-dashboard--guest">
      <Container className="account-container"><header className="account-heading"><p className="account-eyebrow">ANGLING MASTER</p><h1>Moj nalog</h1><p>Prijavi se i pronađi svoje porudžbine i omiljene proizvode.</p></header>
        <div className="account-panel account-guest-panel"><UserRound size={38} /><h2>Tvoje mesto za sve što voliš u ribolovu.</h2><Link className="account-primary-button" to="/prijava">Prijavi se <ArrowRight size={17} /></Link></div>
      </Container>
    </section>
  );

  const cards = [
    ...(isAdmin ? [{ to: profile.mfaEnabled ? "/admin" : "/nalog/detalji?mfa=required", icon: ShieldCheck, title: profile.mfaEnabled ? "Admin panel" : "Podesi admin MFA", text: profile.mfaEnabled ? "Upravljaj proizvodima, porudžbinama i korisnicima." : "Uključi dvofaktorsku zaštitu za pristup administraciji.", art: "admin" }] : []),
    { to: "/nalog/porudzbine", icon: PackageSearch, title: "Moje porudžbine", text: "Pregled svih porudžbina, statusa i istorije kupovine.", art: "orders" },
    { to: "/nalog/detalji", icon: UserRound, title: "Detalji naloga", text: "Uredi lične podatke i podešavanja zaštite svog naloga.", art: "details" },
    { to: "/favoriti", icon: Heart, title: "Favoriti", text: "Omiljeni proizvodi sačuvani za tvoj sledeći ribolov.", art: "favorites" },
  ];

  return (
    <section className="account-dashboard">
      <Container className="account-container">
        <header className="account-heading"><p className="account-eyebrow">ANGLING MASTER</p><h1>Moj nalog</h1><p><strong>{profile.name} {profile.lastname}</strong><span aria-hidden="true"> · </span><span>{profile.email}</span></p></header>
        <div className="account-main-grid">
          <aside className="account-panel account-identity" aria-label="Podaci o nalogu">
            <div className="account-identity-top"><div className="account-avatar" aria-hidden="true"><UserRound size={44} strokeWidth={1.8} /></div><div className="account-identity-copy"><h2>{profile.username}</h2><p><Crown size={16} />{roleLabel}</p><p className="account-email"><Mail size={15} /><span>{profile.email}</span></p><span className="account-status"><i aria-hidden="true" />Prijavljen nalog</span></div></div>
            <dl className="account-meta"><div><dt><CalendarDays size={18} />Član od</dt><dd>{loading ? "Učitavanje…" : displayDate(data?.profile?.createdAt, true)}</dd></div><div><dt><ShieldCheck size={18} />Nivo pristupa</dt><dd>{isAdmin ? "Administrator" : "Korisnik"}</dd></div><div><dt><CheckCheck size={18} />Email</dt><dd>{profile.emailVerifiedAt ? "Potvrđen" : "Nije potvrđen"}</dd></div></dl>
            <button type="button" className="account-logout" disabled={loggingOut} onClick={() => void handleLogout()}><LogOut size={18} />{loggingOut ? "Odjavljivanje…" : "Odjavi se"}</button>
            {logoutError && <p className="account-error" role="alert">{logoutError}</p>}
          </aside>
          <div className="account-actions">
            <div className="account-stats" aria-label="Pregled naloga">
              <Stat to="/nalog/porudzbine" icon={ShoppingCart} title="Porudžbine" value={loading ? "…" : data?.summary?.total ?? "—"} caption="Pogledaj sve" />
              <Stat to="/favoriti" icon={Heart} title="Favoriti" value={favoritesReady ? wishlistCount : wishlistStatus === "error" ? "—" : "…"} caption={wishlistStatus === "error" ? "Pokušaj ponovo" : "Sačuvani proizvodi"} />
              <Stat to="/nalog/porudzbine" icon={Truck} title="Porudžbine u toku" value={loading ? "…" : data?.summary?.active ?? "—"} caption="Proveri statuse" />
              <Stat to="/nalog/detalji#mfa-setup" icon={Settings} title="Zaštita naloga" value={profile.mfaEnabled ? "MFA" : "Podesi"} caption={profile.mfaEnabled ? "Zaštita uključena" : "Uključi MFA"} />
            </div>
            <div className={`account-shortcuts ${!isAdmin ? "account-shortcuts--customer" : ""}`}>
              {cards.map(({ to, icon: Icon, title, text, art }) => <Link key={art} to={to} className={`account-panel account-shortcut account-shortcut--${art}`}><span className="account-icon"><Icon size={26} strokeWidth={1.8} /></span><h2>{title}</h2><p>{text}</p><span className="account-open"><span><ArrowRight size={18} /></span>Otvori</span></Link>)}
            </div>
          </div>
        </div>
        <div className="account-bottom-grid">
          <section className="account-panel account-activity" aria-labelledby="account-activity-title" aria-busy={loading}>
            <div className="account-section-heading"><h2 id="account-activity-title"><Clock3 size={18} />Nedavne aktivnosti</h2><Link to="/nalog/porudzbine">Pogledaj sve <ArrowRight size={16} /></Link></div>
            {loading ? <div className="account-empty" role="status"><RefreshCw className="account-spinner" size={23} /><p>Učitavanje porudžbina…</p></div> : data?.ordersError ? <div className="account-empty"><PackageSearch size={24} /><p>Porudžbine trenutno nisu dostupne.</p><button type="button" onClick={() => setAttempt(value => value + 1)}>Pokušaj ponovo <RefreshCw size={14} /></button></div> : data?.orders?.length ? <ul className="account-activity-list">{data.orders.map(order => <li key={order.id}><Link to={`/nalog/porudzbine?order=${encodeURIComponent(order.orderNumber)}`}><span className="account-activity-icon">{order.status === "delivered" ? <PackageCheck size={22} /> : <ShoppingCart size={22} />}</span><span className="account-activity-copy"><strong>Porudžbina #{order.orderNumber}</strong><span>Status: {statusLabels[order.status] ?? "U obradi"}</span></span><time dateTime={order.createdAt ?? undefined}>{displayDate(order.createdAt)}</time></Link></li>)}</ul> : <div className="account-empty"><PackageSearch size={28} /><p>Još nemaš porudžbina.</p><Link to="/proizvodi">Pronađi opremu za sledeći ribolov <ArrowRight size={15} /></Link></div>}
          </section>
          <section className="account-panel account-promo" aria-labelledby="account-promo-title"><div><p className="account-eyebrow">ANGLING MASTER</p><h2 id="account-promo-title">Oprema za<br />prave ribolovce</h2><p>Sve za tvoj sledeći izlazak na vodu.<br />Na jednom mestu.</p><Link to="/proizvodi" className="account-primary-button">Pogledaj proizvode <ArrowRight size={17} /></Link></div></section>
        </div>
        {!loading && data?.profileError && <p className="account-profile-notice" role="status">Novi podaci o nalogu trenutno nisu dostupni. <button type="button" onClick={() => setAttempt(value => value + 1)}>Osveži podatke</button></p>}
      </Container>
    </section>
  );
}

function Stat({ to, icon: Icon, title, value, caption }: { to: string; icon: typeof Heart; title: string; value: string | number; caption: string }) {
  return <Link to={to} className="account-panel account-stat"><span className="account-icon"><Icon size={25} strokeWidth={1.8} /></span><span className="account-stat-copy"><span>{title}</span><strong>{value}</strong><span className="account-stat-link">{caption}<ArrowRight size={14} /></span></span></Link>;
}

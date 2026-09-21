import { LogOut, PackageSearch, Settings, ShieldCheck, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { logout } from "@/features/auth/auth.service";
import { useAuthStore } from "@/features/auth/auth.store";

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  async function handleLogout() {
    try { await logout(); } finally { setUser(null); navigate("/"); }
  }

  if (!user) {
    return <><PageHero title="Moj nalog" description="Prijavi se da vidiš podatke i porudžbine." /><Container className="py-12"><Link to="/prijava" className="inline-flex h-12 items-center rounded-xl bg-brand-500 px-6 text-sm font-bold text-white">Prijavi se</Link></Container></>;
  }

  const cards = [
    ...(user.role === "admin"
      ? [{
          to: user.mfaEnabled ? "/admin" : "/nalog/detalji?mfa=required",
          icon: ShieldCheck,
          title: user.mfaEnabled ? "Admin panel" : "Podesi admin MFA",
          text: user.mfaEnabled
            ? "Vrati se u administraciju proizvoda, porudžbina i korisnika."
            : "Admin panel je spreman, ali backend zahteva MFA pre pristupa administraciji.",
        }]
      : []),
    { to: "/nalog/porudzbine", icon: PackageSearch, title: "Moje porudžbine", text: "Pregled stvarnih porudžbina i statusa iz baze." },
    { to: "/nalog/detalji", icon: Settings, title: "Detalji naloga", text: "Promeni ime, prezime i korisničko ime." },
    { to: "/nalog/liste-zelja", icon: UserRound, title: "Lista želja", text: "Proizvodi koje si sačuvala za kasnije." },
  ];

  return (
    <>
      <PageHero title="Moj nalog" description={`${user.name} ${user.lastname} · ${user.email}`} />
      <Container className="py-10 sm:py-12 lg:py-14">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-soft dark:shadow-soft-dark">
          <div className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-500/10 text-brand-500"><ShieldCheck size={23} /></span><div><p className="font-bold text-[var(--text)]">{user.username}</p><p className="text-sm text-[var(--text-muted)]">{user.role === "admin" ? "Administrator" : "Korisnički nalog"}</p></div></div>
          <button type="button" onClick={handleLogout} className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] px-4 text-sm font-bold text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500"><LogOut size={17} /> Odjavi se</button>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ to, icon: Icon, title, text }) => <Link key={to} to={to} className="rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-soft transition hover:-translate-y-1 hover:border-brand-500 dark:shadow-soft-dark"><span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><Icon size={21} /></span><h2 className="mt-6 text-lg font-black text-[var(--text)]">{title}</h2><p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{text}</p></Link>)}
        </div>
      </Container>
    </>
  );
}

import { NavLink, useParams } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import legalHero from "@/assets/lifestyle/legal-hero.webp";

const legalPages = {
  "uslovi-online-kupovine": "Uslovi online kupovine",
  "politika-privatnosti": "Politika privatnosti",
  "nacin-isporuke": "Način isporuke",
  "nacin-placanja": "Način plaćanja",
  obavestenja: "Obaveštenja",
} as const;

export function LegalPage() {
  const { slug = "uslovi-online-kupovine" } = useParams();
  const title = legalPages[slug as keyof typeof legalPages] ?? "Pravila i obrasci";

  return (
    <>
      <PageHero title={title} description="Pravne informacije Angling Master prodavnice." backgroundImage={legalHero} />
      <Container className="grid gap-8 py-12 lg:grid-cols-[280px_1fr]">
        <aside className="h-fit rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="mb-3 px-3 text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Pravila i obrasci</p>
          <nav className="space-y-1">
            {Object.entries(legalPages).map(([path, label]) => (
              <NavLink key={path} to={`/pravila-i-obrasci/${path}`} className={({ isActive }) => `block rounded-xl px-3 py-2.5 text-sm transition ${isActive ? "bg-brand-500 text-white" : "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"}`}>{label}</NavLink>
            ))}
          </nav>
        </aside>
        <article className="min-h-[420px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-soft dark:shadow-soft-dark">
          <h2 className="font-brand text-3xl font-black italic text-[var(--text)]">{title}</h2>
          <p className="mt-3 text-sm text-[var(--text-muted)]">Poslednja izmena: —</p>
          <div className="mt-8 space-y-4 text-[var(--text-muted)]"><p>Ovde ide odobren pravni tekst. Namerno nije automatski popunjen da frontend struktura ostane spremna za stvarni sadržaj.</p></div>
        </article>
      </Container>
    </>
  );
}

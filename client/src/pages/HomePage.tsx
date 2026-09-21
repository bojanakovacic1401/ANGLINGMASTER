import { ArrowRight, Headphones, ShieldCheck, Truck, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { Container } from "@/components/layout/Container";

const benefits = [
  [Trophy, "Proveren kvalitet", "Od ribolovaca za ribolovce"],
  [Truck, "Brza dostava", "Širom Srbije"],
  [ShieldCheck, "Sigurna kupovina", "100% bezbedno plaćanje"],
  [Headphones, "Podrška ribolovcima", "Tu smo za sva vaša pitanja"],
] as const;

export function HomePage() {
  return (
    <>
      <section className="brand-pattern relative overflow-hidden border-b border-[var(--border)] bg-[var(--hero-bg)]">
        <Container className="relative grid min-h-[520px] items-center py-20 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="max-w-3xl">
            <p className="mb-4 text-sm font-bold tracking-[0.34em] text-brand-500">ANGLING MASTER</p>
            <h1 className="font-brand text-5xl font-black italic leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">Ribolov je način života.</h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--text-muted)]">Frontend foundation je spreman za finalne hero i product fotografije. Za sada ostaje čist brand layout bez popunjavanja slika.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/proizvodi" className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-500 px-6 font-semibold text-white transition hover:bg-brand-600">Pogledaj proizvode <ArrowRight size={18} /></Link>
              <Link to="/o-nama" className="inline-flex h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 font-semibold text-[var(--text)] transition hover:border-brand-500">O nama</Link>
            </div>
          </div>
          <div className="mt-12 hidden h-[360px] rounded-[28px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-alpha)] lg:block" aria-label="Mesto za buduću hero sliku" />
        </Container>
      </section>

      <section className="border-b border-[var(--border)] bg-[var(--surface)]">
        <Container className="grid gap-6 py-9 sm:grid-cols-2 xl:grid-cols-4">
          {benefits.map(([Icon, title, text]) => (
            <div key={title} className="flex items-start gap-4">
              <Icon className="mt-1 text-brand-500" size={28} />
              <div><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm text-[var(--text-muted)]">{text}</p></div>
            </div>
          ))}
        </Container>
      </section>

      <Container className="py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {["Istaknute kategorije", "Preporučeni proizvodi", "Novi proizvodi"].map((title) => (
            <section key={title} className="min-h-56 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-soft dark:shadow-soft-dark">
              <h2 className="font-brand text-2xl font-black italic">{title}</h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">Struktura je spremna. Finalni sadržaj i slike dodajemo u narednim koracima.</p>
            </section>
          ))}
        </div>
      </Container>
    </>
  );
}

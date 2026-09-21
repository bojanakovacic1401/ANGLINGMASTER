import { Container } from "./Container";

export function PageHero({ eyebrow = "ANGLING MASTER", title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <section className="brand-pattern relative overflow-hidden border-b border-[var(--border)] bg-[var(--hero-bg)]">
      <Container className="relative py-14 sm:py-20">
        <p className="mb-3 text-xs font-bold tracking-[0.34em] text-brand-500">{eyebrow}</p>
        <h1 className="font-brand text-4xl font-black italic tracking-tight text-[var(--text)] sm:text-6xl">{title}</h1>
        {description ? <p className="mt-4 max-w-2xl text-base text-[var(--text-muted)] sm:text-lg">{description}</p> : null}
      </Container>
    </section>
  );
}

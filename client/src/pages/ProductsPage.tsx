import { PageHero } from "@/components/layout/PageHero";
import { Container } from "@/components/layout/Container";

export function ProductsPage() {
  return (
    <>
      <PageHero title="Proizvodi" description="Sve što vam je potrebno za uspešan i moderan ribolov na jednom mestu." />
      <Container className="grid gap-6 py-10 lg:grid-cols-[280px_1fr]">
        <aside className="brand-pattern min-h-[560px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-brand text-xl font-black italic">Kategorije i filteri</h2>
          <p className="mt-2 text-sm text-[var(--text-muted)]">Filter strukturu punimo u Koraku 4.</p>
        </aside>
        <section>
          <div className="mb-5 flex items-center justify-between gap-4"><p className="text-sm text-[var(--text-muted)]">Prikaz proizvoda</p><div className="h-10 w-44 rounded-xl border border-[var(--border)] bg-[var(--surface)]" /></div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark">
                <div className="aspect-square border-b border-[var(--border)] bg-[var(--surface-2)]" />
                <div className="p-4"><div className="h-4 w-3/4 rounded bg-[var(--surface-2)]" /><div className="mt-3 h-3 w-1/2 rounded bg-[var(--surface-2)]" /><div className="mt-5 h-5 w-24 rounded bg-brand-500/20" /></div>
              </div>
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}

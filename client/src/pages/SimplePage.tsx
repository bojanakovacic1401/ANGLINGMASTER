import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import genericHero from "@/assets/lifestyle/generic-hero.webp";

export function SimplePage({ title, description }: { title: string; description?: string }) {
  return (
    <>
      <PageHero title={title} description={description} backgroundImage={genericHero} />
      <Container className="py-14">
        <div className="min-h-64 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text-muted)] shadow-soft dark:shadow-soft-dark">Struktura stranice je spremna za sledeći razvojni korak.</div>
      </Container>
    </>
  );
}

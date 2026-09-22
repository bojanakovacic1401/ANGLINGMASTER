import { NavLink, useParams } from "react-router-dom";
import { Printer } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import { legalContent, type LegalBlock } from "@/content/legalContent";
import legalHero from "@/assets/lifestyle/legal-hero.webp";

const legalPages = [
  ["uslovi-online-kupovine", "Uslovi online kupovine"],
  ["politika-privatnosti", "Politika privatnosti"],
  ["nacin-isporuke", "Način isporuke"],
  ["nacin-placanja", "Način plaćanja"],
  ["obavestenja", "Obaveštenja"],
  ["obrazac-za-odustanak", "Obrazac za odustanak"],
] as const;

export function LegalPage() {
  const { slug = "uslovi-online-kupovine" } = useParams();
  const document = legalContent[slug] ?? legalContent["uslovi-online-kupovine"];
  const isWithdrawalForm = slug === "obrazac-za-odustanak";

  return (
    <>
      <PageHero title={document.title} description="Pravne informacije i obrasci Angling Master internet prodavnice." backgroundImage={legalHero} />
      <Container className="grid gap-8 py-10 sm:py-12 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:sticky lg:top-28">
          <p className="mb-3 px-3 text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Pravila i obrasci</p>
          <nav className="space-y-1">
            {legalPages.map(([path, label]) => (
              <NavLink
                key={path}
                to={`/pravila-i-obrasci/${path}`}
                className={({ isActive }) =>
                  `block rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? "bg-brand-500 text-white"
                      : "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <article className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-soft sm:p-8 lg:p-10 dark:shadow-soft-dark">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-500">Angling Master</p>
              <h2 className="font-brand mt-2 text-3xl font-black italic text-[var(--text)] sm:text-4xl">{document.title}</h2>
              <p className="mt-2 text-xs text-[var(--text-muted)]">Poslednja izmena: 22.09.2026.</p>
            </div>
            {isWithdrawalForm ? (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 text-xs font-bold text-[var(--text)] transition hover:border-brand-500 hover:text-brand-500 print:hidden"
              >
                <Printer size={15} /> Štampaj obrazac
              </button>
            ) : null}
          </div>

          <div className="legal-content mt-7">
            {document.blocks.map((block, index) => (
              <LegalBlockView key={`${block.type}-${index}`} block={block} />
            ))}
          </div>
        </article>
      </Container>
    </>
  );
}

function LegalBlockView({ block }: { block: LegalBlock }) {
  if (block.type === "line") return <div className="legal-form-line" aria-hidden="true" />;
  if (block.type === "h2") return <h2 dangerouslySetInnerHTML={{ __html: block.html }} />;
  if (block.type === "h3") return <h3 dangerouslySetInnerHTML={{ __html: block.html }} />;
  if (block.type === "connector") return <p className="legal-connector" dangerouslySetInnerHTML={{ __html: block.html }} />;
  return <p dangerouslySetInnerHTML={{ __html: block.html }} />;
}

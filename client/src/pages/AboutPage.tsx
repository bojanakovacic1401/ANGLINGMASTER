import { Container } from "@/components/layout/Container";
import { PageHero } from "@/components/layout/PageHero";
import storyImage from "@/assets/lifestyle/story.webp";
import genericHero from "@/assets/lifestyle/generic-hero.webp";

export function AboutPage() {
  return (
    <>
      <PageHero title="O nama" backgroundImage={genericHero} />

      <main className="bg-[var(--bg)]">
        <Container className="py-12 sm:py-16 lg:py-20">
          <section className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] lg:gap-14">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-brand-500">Angling Master</p>
              <h2 className="font-brand max-w-3xl text-3xl font-black italic leading-tight text-[var(--text)] sm:text-4xl lg:text-5xl">
                Iskustvo sa takmičarskih voda pretočeno u proizvode za svakog ribolovca.
              </h2>

              <div className="mt-8 space-y-5 text-[15px] leading-7 text-[var(--text-muted)] sm:text-base sm:leading-8">
                <p>
                  <strong className="font-semibold text-[var(--text)]">Angling Master</strong> je domaći brend nastao iz dugogodišnjeg iskustva, znanja i istinske ljubavi prema sportskom ribolovu.
                </p>

                <p>
                  Osnivač brenda, <strong className="font-semibold text-[var(--text)]">Aleksandar Mihailović</strong>, višestruki je prvak Srbije i osvajač nekoliko svetskih medalja u sportskom ribolovu. Tokom dugogodišnje takmičarske karijere stekao je iskustvo na domaćim i međunarodnim vodama, a upravo iz želje da to znanje prenese drugim ribolovcima nastao je Angling Master.
                </p>

                <p>
                  Naša misija je jednostavna – da ponudimo <strong className="font-semibold text-[var(--text)]">kvalitetne, pouzdane i pristupačne proizvode</strong> koje mogu koristiti kako iskusni takmičari, tako i rekreativni ribolovci.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark">
              <img src={storyImage} alt="Angling Master ribolovačka priča" className="aspect-[4/3] w-full object-cover" />
            </div>
          </section>

          <section className="mt-14 grid gap-5 sm:grid-cols-2 lg:mt-20 lg:grid-cols-3">
            <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7">
              <p className="font-brand text-4xl font-black italic text-brand-500">100+</p>
              <h3 className="mt-3 text-lg font-bold text-[var(--text)]">Različitih artikala</h3>
              <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
                Danas proizvodimo više od 100 različitih artikala namenjenih gotovo svim tehnikama ribolova.
              </p>
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7">
              <p className="font-brand text-4xl font-black italic text-brand-500">Iskustvo</p>
              <h3 className="mt-3 text-lg font-bold text-[var(--text)]">Razvoj na vodi</h3>
              <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
                Poseban deo naše proizvodnje čine mamci razvijeni na osnovu praktičnog iskustva stečenog tokom godina provedenih na vodi i velikim takmičenjima.
              </p>
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:col-span-2 sm:p-7 lg:col-span-1">
              <p className="font-brand text-4xl font-black italic text-brand-500">2</p>
              <h3 className="mt-3 text-lg font-bold text-[var(--text)]">Maloprodajna objekta</h3>
              <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
                Pored sopstvene proizvodnje, Angling Master posluje i kroz dva maloprodajna objekta ribolovačke opreme.
              </p>
            </article>
          </section>

          <section className="mt-14 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-7 sm:p-9 lg:mt-20 lg:p-12">
            <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.28em] text-brand-500">Proizvodnja i kvalitet</p>
                <h2 className="font-brand mt-3 text-3xl font-black italic text-[var(--text)] sm:text-4xl">
                  Pažljivo odabrane sirovine i proizvodi nastali iz prakse.
                </h2>
              </div>

              <div className="space-y-5 text-[15px] leading-7 text-[var(--text-muted)] sm:text-base sm:leading-8">
                <p>
                  Svi naši proizvodi izrađuju se od pažljivo odabranih, prirodnih sirovina koje ne štete životnoj sredini, uz poštovanje odgovarajućih standarda i EU sertifikata.
                </p>
                <p>
                  U našim prodavnicama ribolovci mogu pronaći širok izbor pribora, mamaca i opreme za različite stilove ribolova.
                </p>
              </div>
            </div>
          </section>

          <section className="mt-14 grid gap-8 lg:mt-20 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-14">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.28em] text-brand-500">Apatin</p>
              <h2 className="font-brand mt-3 text-3xl font-black italic leading-tight text-[var(--text)] sm:text-4xl">
                Više od prodaje opreme.
              </h2>
            </div>

            <div className="space-y-5 text-[15px] leading-7 text-[var(--text-muted)] sm:text-base sm:leading-8">
              <p>
                Jedan od naših objekata nalazi se na marini u Apatinu, na području koje smatramo jednim od najlepših ribolovačkih terena u Vojvodini.
              </p>
              <p>
                Naš cilj nije samo prodaja opreme, već stvaranje mesta na kojem ribolovci mogu dobiti kvalitetan proizvod, stručan savet i preporuku zasnovanu na stvarnom iskustvu.
              </p>
            </div>
          </section>

          <section className="mt-14 border-t border-[var(--border)] pt-10 text-center lg:mt-20 lg:pt-12">
            <p className="font-brand mx-auto max-w-4xl text-2xl font-black italic leading-snug text-[var(--text)] sm:text-3xl lg:text-4xl">
              Angling Master – iskustvo sa takmičarskih voda pretočeno u proizvode za svakog ribolovca.
            </p>
          </section>
        </Container>
      </main>
    </>
  );
}

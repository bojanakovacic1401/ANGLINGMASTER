import { ArrowRight, Box, Store, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import heroLight from "@/assets/about/about-hero-light.png";
import heroDark from "@/assets/about/about-hero-dark.png";
import productionLight from "@/assets/about/about-production-light.png";
import productionDark from "@/assets/about/about-production-dark.png";
import mapLight from "@/assets/about/about-map-light.png";
import mapDark from "@/assets/about/about-map-dark.png";
import footerLight from "@/assets/about/about-footer-light.png";
import footerDark from "@/assets/about/about-footer-dark.png";

export function AboutPage() {
  return (
    <div className="overflow-hidden bg-[#f7f5f1] text-[#111827] dark:bg-[var(--bg)] dark:text-white">
      <section className="relative isolate min-h-[560px] overflow-hidden border-b border-black/10 dark:border-white/10 sm:min-h-[620px] lg:min-h-[680px]">
        <ThemeImage
          lightSrc={heroLight}
          darkSrc={heroDark}
          alt="Angling Master priča uz jezero"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/60 to-white/10 dark:from-black/80 dark:via-black/50 dark:to-black/20" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#f7f5f1] to-transparent dark:from-[var(--bg)]" />

        <Container className="relative flex min-h-[560px] items-center py-12 sm:min-h-[620px] sm:py-16 lg:min-h-[680px] lg:py-20">
          <div className="w-full">
            <div className="max-w-[720px] pt-6 sm:pt-10 lg:pt-14">
              <p className="text-xs font-black uppercase tracking-[0.28em] text-brand-500 sm:text-sm">Naša priča</p>
              <h1 className="font-brand mt-4 max-w-[10ch] text-[clamp(3.4rem,7vw,7.2rem)] leading-[0.88] tracking-[-0.045em] text-[#111827] dark:text-white">
                Angling Master
              </h1>
              <p className="mt-5 max-w-[620px] text-xl font-extrabold leading-tight text-[#17202a] sm:text-2xl lg:text-3xl dark:text-white/95">
                Iskustvo sa takmičarskih voda pretočeno u proizvode za svakog ribolovca.
              </p>
              <p className="mt-5 max-w-[610px] text-[15px] leading-7 text-[#4b5563] sm:text-base sm:leading-8 dark:text-white/70">
                Ribolov nas inspiriše, pokreće i povezuje. Kroz godine na vodi stvorili smo znanje, iskustvo i proizvode kojima veruju ribolovci širom Srbije i regiona.
              </p>


            </div>

          </div>
        </Container>
      </section>

      <section className="border-b border-black/10 bg-[#f7f5f1] dark:border-white/10 dark:bg-[var(--bg)]">
        <Container className="py-14 sm:py-16 lg:py-20">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.26em] text-brand-500">Filozofija osnivača</p>
            <h2 className="font-brand mt-3 max-w-[18ch] text-4xl leading-[0.98] sm:text-5xl lg:text-6xl">
              Više od brenda – život posvećen ribolovu.
            </h2>

            <div className="mt-8 grid gap-x-12 gap-y-5 text-[15px] leading-7 text-[#59616b] sm:text-base sm:leading-8 lg:grid-cols-2 lg:gap-x-16 dark:text-white/70">
              <div className="space-y-5">
                <p>
                  Aleksandar Mihailović iz Bogojeva odrastao je uz vodu i ribolov, a najveći deo svog iskustva gradio je kroz pecanje udicom na plovak i ozbiljan takmičarski rad. Tokom karijere postao je višestruki prvak države, nastupao za reprezentaciju i osvajao medalje na najvećim međunarodnim takmičenjima, uključujući i rezultat koji je ostao upisan kao prva svetska medalja za sportski ribolov u opštini Apatin.
                </p>
                <p>
                  Takmičenja su ga naučila da u ribolovu nema nevažnih detalja. Izbor mamca, primame, sistema i pribora mora da ima razlog, a prava vrednost opreme vidi se tek na vodi. Upravo to iskustvo danas stoji iza načina na koji bira proizvode i pristupa svakom ribolovcu kroz Angling Master.
                </p>
              </div>

              <div className="space-y-5">
                <p>
                  Veza sa Apatinom godinama je postajala sve jača, pa je na marini nastao i Angling Master Shop — mesto zamišljeno da ribolovcima ponudi kvalitetnu opremu, žive mamce dostupne u svako doba i, jednako važno, konkretan savet iz prakse. Aleksandar okolne vode smatra jednim od najlepših ribolovačkih terena u Vojvodini i upravo tu svakodnevno nastavlja da testira, uči i prenosi iskustvo drugima.
                </p>
                <p className="font-bold text-[#111827] dark:text-white">
                  Angling Master je zato više od prodavnice i brenda — to je nastavak života posvećenog ribolovu, takmičenju i ideji da se znanje stečeno na vodi deli sa ljudima koji imaju istu strast.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-b border-black/10 bg-white/80 dark:border-white/10 dark:bg-[var(--bg)]">
        <Container>
          <div className="grid sm:grid-cols-3">
            {stats.map(({ icon: Icon, value, title, subtitle }, index) => (
              <div key={title} className={`flex items-center gap-4 py-7 sm:px-8 lg:py-9 ${index ? "sm:border-l sm:border-black/10 dark:sm:border-white/10" : ""}`}>
                <Icon size={34} strokeWidth={1.8} className="shrink-0 text-brand-500" />
                <div>
                  <p className="font-brand text-3xl leading-none sm:text-4xl">{value}</p>
                  <p className="mt-1 text-sm font-black text-[#202833] dark:text-white">{title}</p>
                  <p className="mt-0.5 text-xs text-[#69727b] dark:text-white/50">{subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="relative isolate overflow-hidden border-b border-black/10 bg-[#fdfdfd] dark:border-white/10 dark:bg-[#010609]">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[61%] lg:block">
          <ThemeImage
            lightSrc={productionLight}
            darkSrc={productionDark}
            alt=""
            className="h-full w-full object-cover object-center"
          />
        </div>

        <Container className="relative py-14 sm:py-16 lg:min-h-[670px] lg:py-20">
          <div className="grid gap-8 lg:grid-cols-[0.88fr_1.12fr] lg:items-center">
            <div className="relative z-10 max-w-[650px]">
              <p className="text-xs font-black uppercase tracking-[0.26em] text-brand-500">Proizvodnja i kvalitet</p>
              <h2 className="font-brand mt-3 max-w-[13ch] text-4xl leading-[0.98] sm:text-5xl lg:text-6xl">
                Pažljivo odabrane sirovine i proizvodi nastali iz prakse.
              </h2>
              <div className="mt-6 max-w-[610px] space-y-4 text-[15px] leading-7 text-[#59616b] sm:text-base dark:text-white/70">
                <p>
                  Koristimo proverene sirovine i sarađujemo sa pouzdanim proizvođačima kako bismo obezbedili vrhunski kvalitet. Svaki proizvod testiramo na vodi, u realnim uslovima, jer verujemo da samo praksa daje prave odgovore.
                </p>
              </div>
              <Link to="/proizvodi" className="brand-action-glow mt-7 inline-flex h-12 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-black text-white transition hover:bg-brand-600">
                Saznaj više o proizvodima <ArrowRight size={16} />
              </Link>

            </div>

            <div className="overflow-hidden lg:hidden">
              <ThemeImage
                lightSrc={productionLight}
                darkSrc={productionDark}
                alt="Angling Master proizvodnja i prihrana"
                className="aspect-[4/3] w-full object-cover object-center"
              />
            </div>
          </div>
        </Container>
      </section>

      <section className="border-b border-black/10 bg-white dark:border-white/10 dark:bg-[var(--bg)]">
        <Container className="py-14 sm:py-16 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-[0.84fr_1.16fr] lg:items-center lg:gap-12">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.26em] text-brand-500">Apatin</p>
              <h2 className="font-brand mt-3 max-w-[11ch] text-4xl leading-[0.98] sm:text-5xl lg:text-6xl">Više od prodaje opreme.</h2>
              <div className="mt-6 space-y-4 text-[15px] leading-7 text-[#59616b] sm:text-base dark:text-white/70">
                <p>
                  U srcu ribolova na Dunavu – naša marina u Apatinu. Ovde možete pronaći pažljivo odabrani asortiman, dobiti stručan savet i podeliti iskustva sa ljudima koji žive za ribolov, baš kao i vi.
                </p>
                <p>
                  Bilo da ste u prolazu, planirate pecanje na Dunavu ili vam je potreban savet – uvek ste dobrodošli.
                </p>
              </div>
              <Link to="/kontakt" className="brand-action-glow mt-7 inline-flex h-12 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-black text-white transition hover:bg-brand-600">
                Poseti nas u Apatinu <ArrowRight size={16} />
              </Link>

            </div>

            <div className="overflow-hidden border border-black/10 bg-[#f4f1eb] dark:border-white/10 dark:bg-[var(--bg)]">
              <ThemeImage lightSrc={mapLight} darkSrc={mapDark} alt="Apatin Marina mapa" className="aspect-[16/10] w-full object-cover object-center" />
            </div>
          </div>
        </Container>
      </section>

      <section className="relative isolate min-h-[340px] overflow-hidden sm:min-h-[390px] lg:min-h-[440px]">
        <ThemeImage lightSrc={footerLight} darkSrc={footerDark} alt="Ribolovac na jezeru" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-l from-black/50 via-black/18 to-transparent dark:from-black/66 dark:via-black/28 dark:to-black/5" />
      </section>
    </div>
  );
}

function ThemeImage({ lightSrc, darkSrc, alt, className }: { lightSrc: string; darkSrc: string; alt: string; className: string }) {
  return (
    <>
      <img src={lightSrc} alt={alt} className={`dark:hidden ${className}`} />
      <img src={darkSrc} alt={alt} className={`hidden dark:block ${className}`} />
    </>
  );
}

const stats = [
  { icon: Box, value: "100+", title: "Različitih artikala", subtitle: "Širok asortiman" },
  { icon: Trophy, value: "Iskustvo", title: "Razvoj na vodi", subtitle: "Praksa pre svega" },
  { icon: Store, value: "2", title: "Maloprodajna objekta", subtitle: "Direktan kontakt" },
] as const;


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
    <div className="overflow-hidden bg-[#f7f5f1] text-[#111827] dark:bg-[#070a0c] dark:text-white">
      <section className="relative isolate min-h-[560px] overflow-hidden border-b border-black/10 dark:border-white/10 sm:min-h-[620px] lg:min-h-[680px]">
        <ThemeImage
          lightSrc={heroLight}
          darkSrc={heroDark}
          alt="Angling Master priča uz jezero"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/60 to-white/10 dark:from-black/80 dark:via-black/50 dark:to-black/20" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#f7f5f1] to-transparent dark:from-[#070a0c]" />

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

      <section className="border-b border-black/10 bg-[#f7f5f1] dark:border-white/10 dark:bg-[#090d10]">
        <Container className="py-14 sm:py-16 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.92fr)] lg:items-stretch lg:gap-14">
            <div className="max-w-[720px]">
              <p className="text-xs font-black uppercase tracking-[0.26em] text-brand-500">Filozofija osnivača</p>
              <h2 className="font-brand mt-3 max-w-[13ch] text-4xl leading-[0.98] sm:text-5xl lg:text-6xl">
                Više od brenda – život posvećen ribolovu.
              </h2>
              <div className="mt-6 space-y-4 text-[15px] leading-7 text-[#59616b] sm:text-base dark:text-white/70">
                <p>
                  Angling Master je nastao iz ljubavi prema ribolovu koju živi Aleksandar Mihailović – takmičar, entuzijasta i čovek koji veruje da se pravo znanje stiče na vodi.
                </p>
                <p>
                  Naše iskustvo sa takmičarskih voda, godine testiranja i rada sa ribolovcima, pretočili smo u proizvode koji prave razliku. Naša misija je jednostavna – da svakom ribolovcu pružimo pouzdanu opremu, proverene mamce i iskren savet.
                </p>
                <p className="font-bold text-[#111827] dark:text-white">Jer ribolov nije samo hobi. To je način života.</p>
              </div>
            </div>

            <aside className="flex items-end justify-end border-l border-black/10 px-2 py-6 text-right dark:border-white/10 sm:px-5 lg:px-8">
              <div className="max-w-[420px]">
                <div className="text-4xl font-semibold leading-none text-brand-500/75">“</div>
                <blockquote className="mt-2 text-lg font-normal leading-8 text-[#4b5563] sm:text-xl dark:text-white/58">
                  Na vodi sam naučio da su detalji najvažniji. Zato pravimo proizvode u koje i sami verujemo.
                </blockquote>
                <div className="ml-auto mt-5 h-px w-14 bg-brand-500/45" />
                <p className="mt-4 text-sm font-semibold text-[#374151] dark:text-white/66">Aleksandar Mihailović</p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8a929b] dark:text-white/32">Osnivač Angling Master-a</p>
              </div>
            </aside>
          </div>
        </Container>
      </section>

      <section className="border-b border-black/10 bg-white/80 dark:border-white/10 dark:bg-[#070a0c]">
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

      <section className="relative isolate overflow-hidden border-b border-black/10 bg-white dark:border-white/10 dark:bg-[#010509]">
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

      <section className="border-b border-black/10 bg-white dark:border-white/10 dark:bg-[#070a0c]">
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

            <div className="overflow-hidden border border-black/10 bg-[#f4f1eb] dark:border-white/10 dark:bg-[#0d1216]">
              <ThemeImage lightSrc={mapLight} darkSrc={mapDark} alt="Apatin Marina mapa" className="aspect-[16/10] w-full object-cover object-center" />
            </div>
          </div>
        </Container>
      </section>

      <section className="relative isolate min-h-[340px] overflow-hidden sm:min-h-[390px] lg:min-h-[440px]">
        <ThemeImage lightSrc={footerLight} darkSrc={footerDark} alt="Ribolovac na jezeru" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-l from-black/50 via-black/18 to-transparent dark:from-black/66 dark:via-black/28 dark:to-black/5" />
        <Container className="relative flex min-h-[340px] items-center justify-end py-12 sm:min-h-[390px] lg:min-h-[440px]">
          <div className="max-w-[520px] text-right text-white">
            <p className="text-lg font-medium leading-8 text-white/82 sm:text-xl lg:text-2xl lg:leading-9">
              Angling Master – iskustvo sa takmičarskih voda pretočeno u proizvode za svakog ribolovca.
            </p>
            <div className="ml-auto mt-5 h-px w-16 bg-brand-500/70" />
          </div>
        </Container>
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


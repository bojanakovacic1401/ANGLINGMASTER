import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  Fish,
  ShieldCheck,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Container } from "@/components/layout/Container";
import { ProductGrid } from "@/components/common/ProductGrid";
import { CategoryCard } from "@/features/home/components/CategoryCard";
import { featuredProducts, homeCategories } from "@/features/home/home.data";

export function HomePage() {
  return (
    <>
      <section className="home-hero brand-pattern relative overflow-hidden border-b border-[var(--border)] bg-[var(--hero-bg)]">
        <div className="home-hero-orb" aria-hidden="true" />
        <Container className="relative grid min-h-[590px] items-center gap-12 py-16 lg:grid-cols-[1.03fr_.97fr] lg:py-20 xl:min-h-[650px]">
          <div className="relative z-10 max-w-[760px]">
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-8 bg-brand-500" />
              <p className="text-xs font-extrabold uppercase tracking-[0.34em] text-brand-500 sm:text-sm">Angling Master</p>
            </div>

            <h1 className="font-brand max-w-[760px] text-[clamp(3.5rem,8vw,7.2rem)] font-black italic leading-[0.83] tracking-[-0.045em] text-[var(--text)]">
              Ribolov je način života.
            </h1>

            <p className="mt-7 max-w-[600px] text-base leading-7 text-[var(--text-muted)] sm:text-lg sm:leading-8">
              Oprema, mamci i dodaci za ribolovce koji biraju proverene proizvode, jednostavnu kupovinu i pouzdanu dostavu.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/proizvodi"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-bold text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                Pogledaj proizvode
                <ArrowRight size={18} />
              </Link>
              <Link
                to="/kategorije"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alpha)] px-6 text-sm font-bold text-[var(--text)] backdrop-blur-sm transition hover:border-brand-500 hover:text-brand-500"
              >
                Istraži kategorije
                <ChevronRight size={17} />
              </Link>
            </div>

            <div className="mt-10 grid max-w-[650px] gap-3 sm:grid-cols-3">
              <HeroPoint icon={Truck} label="Brza dostava" />
              <HeroPoint icon={ShieldCheck} label="Sigurna kupovina" />
              <HeroPoint icon={Fish} label="Za moderne ribolovce" />
            </div>
          </div>

          <div className="relative hidden min-h-[470px] lg:block">
            <div className="home-hero-media absolute inset-0 overflow-hidden rounded-[30px] border border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark">
              <div className="absolute inset-0 brand-pattern" />
              <div className="absolute inset-7 rounded-[24px] border border-dashed border-[var(--border-strong)]" />
              <div className="absolute inset-0 grid place-items-center p-10 text-center">
                <div>
                  <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface-alpha)] text-brand-500 backdrop-blur-sm">
                    <Fish size={30} strokeWidth={1.6} />
                  </span>
                  <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.26em] text-[var(--text-muted)]">Hero fotografija</p>
                  <p className="mx-auto mt-2 max-w-[280px] text-sm leading-6 text-[var(--text-muted)]">
                    Mesto je spremno za finalnu fishing / sunset fotografiju.
                  </p>
                </div>
              </div>
              <span className="absolute bottom-7 right-7 h-1 w-28 -skew-x-12 rounded-full bg-brand-500" />
            </div>
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Ponuda"
            title="Sve za tvoj sledeći izlazak na vodu"
            description="Kategorije su postavljene kao reusable kartice i kasnije mogu direktno da se povežu sa podacima sa backenda."
            action={{ label: "Sve kategorije", href: "/kategorije" }}
          />

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {homeCategories.map((category) => (
              <CategoryCard key={category.title} {...category} />
            ))}
          </div>
        </Container>
      </section>

      <section className="border-y border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20">
        <Container>
          <SectionHeading
            eyebrow="Izdvajamo"
            title="Proizvodi koje prvo primećuješ"
            description="Za sada su ovo mock podaci bez finalnih fotografija. U API koraku menjamo ih stvarnim proizvodima bez promene layouta."
            action={{ label: "Svi proizvodi", href: "/proizvodi" }}
          />

          <div className="mt-8">
            <ProductGrid products={featuredProducts} />
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container>
          <div className="brand-story brand-pattern relative overflow-hidden rounded-[28px] border border-[var(--border)] bg-[var(--surface)] px-6 py-10 shadow-soft dark:shadow-soft-dark sm:px-10 lg:grid lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-16 lg:px-14 lg:py-14">
            <div className="relative min-h-[280px] overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface-2)]">
              <div className="absolute inset-6 rounded-[18px] border border-dashed border-[var(--border-strong)]" />
              <div className="absolute inset-0 grid place-items-center px-8 text-center">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-brand-500">Brand fotografija</span>
                  <p className="mt-3 max-w-[300px] text-sm leading-6 text-[var(--text-muted)]">
                    Ovde kasnije ide lifestyle fotografija koja povezuje proizvode, ribolov i identitet brenda.
                  </p>
                </div>
              </div>
            </div>

            <div className="relative mt-9 lg:mt-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-brand-500">Od ribolovaca za ribolovce</p>
              <h2 className="font-brand mt-3 max-w-[700px] text-4xl font-black italic leading-[0.98] tracking-tight text-[var(--text)] sm:text-5xl lg:text-6xl">
                Oprema koja pripada istom svetu kao i tvoj ribolov.
              </h2>
              <p className="mt-5 max-w-[630px] text-sm leading-7 text-[var(--text-muted)] sm:text-base">
                Ceo frontend prati isti vizuelni jezik: tamne površine, čiste svetle varijante, narandžasti akcenat i diskretan hex detalj inspirisan ambalažom proizvoda.
              </p>

              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                {["Konzistentan light / dark sistem", "Jasna e-commerce hijerarhija", "Responsive od mobilnog do desktopa", "Spremno za kasniju API integraciju"].map((item) => (
                  <div key={item} className="flex items-start gap-2.5 text-sm font-semibold text-[var(--text)]">
                    <CircleCheck size={18} className="mt-0.5 shrink-0 text-brand-500" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <Link to="/o-nama" className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-brand-500 transition hover:text-brand-600">
                Saznaj više o Angling Masteru
                <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <section className="pb-16 sm:pb-20">
        <Container>
          <div className="home-cta relative overflow-hidden rounded-[28px] bg-[#101417] px-6 py-10 text-white sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-12 lg:px-14 lg:py-12">
            <div className="home-cta-pattern" aria-hidden="true" />
            <div className="relative max-w-[780px]">
              <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-brand-400">Angling Master</p>
              <h2 className="font-brand mt-3 text-4xl font-black italic leading-none tracking-tight sm:text-5xl">Spreman za sledeći ribolov?</h2>
              <p className="mt-4 max-w-[620px] text-sm leading-7 text-white/65 sm:text-base">
                Pregledaj ponudu po kategorijama i pronađi ono što ti treba bez suvišnih koraka.
              </p>
            </div>
            <Link
              to="/proizvodi"
              className="relative mt-7 inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-bold text-white transition hover:bg-brand-600 lg:mt-0"
            >
              Idi na proizvode
              <ArrowRight size={18} />
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}

type HeroPointProps = {
  icon: LucideIcon;
  label: string;
};

function HeroPoint({ icon: Icon, label }: HeroPointProps) {
  return (
    <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-muted)] sm:text-sm">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-alpha)] text-brand-500">
        <Icon size={16} />
      </span>
      <span>{label}</span>
    </div>
  );
}

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description: string;
  action?: { label: string; href: string };
};

function SectionHeading({ eyebrow, title, description, action }: SectionHeadingProps) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-[760px]">
        <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-brand-500">{eyebrow}</p>
        <h2 className="font-brand mt-2 text-4xl font-black italic leading-none tracking-tight text-[var(--text)] sm:text-5xl">{title}</h2>
        <p className="mt-4 max-w-[680px] text-sm leading-7 text-[var(--text-muted)] sm:text-base">{description}</p>
      </div>
      {action ? (
        <Link to={action.href} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand-500 transition hover:text-brand-600">
          {action.label}
          <ArrowRight size={16} />
        </Link>
      ) : null}
    </div>
  );
}

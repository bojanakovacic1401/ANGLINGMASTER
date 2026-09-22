import { ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ProductGrid } from "@/components/common/ProductGrid";
import { Container } from "@/components/layout/Container";
import { CategoryCard } from "@/features/home/components/CategoryCard";
import { listAllProducts } from "@/features/products/product.service";
import { categoryHref, type ShopProduct } from "@/features/products/products.data";
import homeHeroLight from "@/assets/lifestyle/home-hero-light-2048x555.png";
import homeHeroDark from "@/assets/lifestyle/home-hero-dark-exact-user-20260922.png";
import { useTheme } from "@/hooks/useTheme";
import waftersCategoryLight from "@/assets/categories/wafters-light.png";
import waftersCategoryDark from "@/assets/categories/wafters-dark.png";
import additivesCategoryLight from "@/assets/categories/additives-light.png";
import additivesCategoryDark from "@/assets/categories/additives-dark.png";
import prihranaCategoryLight from "@/assets/categories/prihrana-light.png";
import prihranaCategoryDark from "@/assets/categories/prihrana-dark.png";
import kuvaneZitariceLight from "@/assets/categories/kuvane-zitarice-light.png";
import kuvaneZitariceDark from "@/assets/categories/kuvane-zitarice-dark.png";
import aromeAditiviLight from "@/assets/categories/arome-i-aditivi-light.png";
import aromeAditiviDark from "@/assets/categories/arome-i-aditivi-dark.png";

const representativeCategories: Array<{ title: string; description: string; href: string; backgroundLight?: string; backgroundDark?: string }> = [
  {
    title: "Prihrana",
    description: "Prihrana za method, feeder i šaranski ribolov.",
    href: categoryHref("Prihrana"),
    backgroundLight: prihranaCategoryLight,
    backgroundDark: prihranaCategoryDark,
  },
  {
    title: "Wafters",
    description: "Balansirani mamci za preciznu prezentaciju na hranilištu.",
    href: categoryHref("Wafters"),
    backgroundLight: waftersCategoryLight,
    backgroundDark: waftersCategoryDark,
  },
  {
    title: "Kuvane žitarice",
    description: "Spremne kuvane žitarice za prihranu i mamčenje, idealne za brzo formiranje atraktivnog hranilišta.",
    href: categoryHref("Kuvane žitarice"),
    backgroundLight: kuvaneZitariceLight,
    backgroundDark: kuvaneZitariceDark,
  },
  {
    title: "Aditivi",
    description: "Dodaci i pojačivači za prilagođavanje prihrane i mamaca uslovima na vodi.",
    href: categoryHref("Aditivi"),
    backgroundLight: additivesCategoryLight,
    backgroundDark: additivesCategoryDark,
  },
  {
    title: "Arome i aditivi",
    description: "Tečne arome, pojačivači i aditivi za dodatnu atraktivnost prihrane i mamaca.",
    href: categoryHref("Arome i aditivi"),
    backgroundLight: aromeAditiviLight,
    backgroundDark: aromeAditiviDark,
  },
];

export function HomePage() {
  const { theme } = useTheme();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listAllProducts()
      .then((result) => active && setProducts(result))
      .catch(() => active && setProducts([]))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const featuredProducts = useMemo(
    () => [...products].filter((product) => product.available).slice(0, 4),
    [products],
  );

  return (
    <>
      <section className={`home-hero relative min-h-[500px] overflow-hidden bg-[var(--home-hero-edge)] sm:min-h-[500px] lg:min-h-0 ${theme === "dark" ? "lg:aspect-[2048/682]" : "lg:aspect-[2048/555]"}`}>
        <img
          src={homeHeroLight}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center dark:hidden"
        />
        <img
          src={homeHeroDark}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden h-full w-full select-none object-cover object-center dark:block"
        />
        <div className="absolute inset-0 z-20">
          <Container className="flex h-full items-center">
            <div className="w-full max-w-[560px]">
              <p className="mb-8 text-xs font-black uppercase tracking-[0.38em] text-brand-500 sm:text-sm">
                ANGLING MASTER
              </p>
              <h1
                className={`font-brand text-[clamp(3.2rem,7vw,6.6rem)] leading-[0.84] tracking-[-0.045em] ${
                  theme === "dark" ? "text-white" : "text-[#101820]"
                }`}
              >
                Više od <span className="block text-brand-500">ribolova.</span>
              </h1>
              <p
                className={`mt-2 max-w-[430px] text-left text-base font-normal leading-6 sm:text-lg ${
                  theme === "dark" ? "text-white/90" : "text-[#17212b]/90"
                }`}
              >
                Kvalitetna prihrana, mamci i oprema
                <span className="block">za sve ribolovce.</span>
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/proizvodi"
                  className="brand-action-glow inline-flex h-12 items-center gap-2 rounded-lg bg-brand-500 px-6 text-sm font-black text-[#070a0d] transition hover:bg-brand-600"
                >
                  Pogledaj proizvode <ArrowRight size={18} />
                </Link>
                <Link
                  to="/o-nama"
                  className={`inline-flex h-12 items-center gap-2 rounded-lg border px-7 text-sm font-black backdrop-blur-sm transition hover:border-brand-500 hover:text-brand-500 ${
                    theme === "dark"
                      ? "border-white/35 bg-[#0a0e11]/92 text-white"
                      : "border-[#29323a]/35 bg-white/80 text-[#17212b]"
                  }`}
                >
                  Naša priča
                </Link>
              </div>
              <div
                className={`mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-bold uppercase tracking-[0.30em] sm:text-xs ${
                  theme === "dark" ? "text-white/65" : "text-[#24303b]/65"
                }`}
              >
                <span>Kvalitet</span><span className="opacity-45">|</span><span>Iskustvo</span><span className="opacity-45">|</span><span>Veći ulovi</span>
              </div>
            </div>
          </Container>
        </div>
      </section>

      <section className="-mt-px bg-[var(--home-hero-edge)] py-16 sm:py-20">
        <Container>
          <SectionHeading eyebrow="Kategorije" title="Sve za uspešan ribolov" description="Od prihrane i mamaca do dodataka i opreme za tvoju sledeću sesiju na vodi." />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 lg:gap-5">
            {representativeCategories.map((category) => <CategoryCard key={category.title} {...category} />)}
          </div>
        </Container>
      </section>

      <section className="border-y border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20">
        <Container>
          <SectionHeading eyebrow="Izdvojeni proizvodi" title="Izbor za pravi ribolov" description="Aktuelni proizvodi iz Angling Master ponude, sa cenom i dostupnošću iz prodavnice." action={{ label: "Pogledaj sve proizvode", href: "/proizvodi" }} />
          <div className="mt-8">
            {loading ? <div className="grid min-h-[260px] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div> : featuredProducts.length ? <ProductGrid products={featuredProducts} /> : <EmptyCatalog />}
          </div>
        </Container>
      </section>
    </>
  );
}

type SectionHeadingProps = { eyebrow: string; title: string; description: string; action?: { label: string; href: string } };
function SectionHeading({ eyebrow, title, description, action }: SectionHeadingProps) { return <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div className="max-w-[760px]"><p className="text-xs font-extrabold uppercase tracking-[0.28em] text-brand-500">{eyebrow}</p><h2 className="font-brand mt-2 text-4xl leading-none tracking-tight text-[var(--text)] sm:text-5xl">{title}</h2><p className="mt-4 max-w-[680px] text-sm leading-7 text-[var(--text-muted)] sm:text-base">{description}</p></div>{action ? <Link to={action.href} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand-500 transition hover:text-brand-600">{action.label}<ArrowRight size={16} /></Link> : null}</div>; }
function EmptyCatalog() { return <div className="col-span-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><p className="font-brand text-2xl text-[var(--text)]">Ponuda se trenutno ažurira</p><p className="mt-2 text-sm text-[var(--text-muted)]">Proizvodi će uskoro ponovo biti dostupni.</p></div>; }

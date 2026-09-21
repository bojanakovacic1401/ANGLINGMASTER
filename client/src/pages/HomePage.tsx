import { ArrowRight, ChevronRight, CircleCheck, Fish, PackageOpen, ShieldCheck, Sparkles, Truck, Droplets, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ProductGrid } from "@/components/common/ProductGrid";
import { Container } from "@/components/layout/Container";
import { CategoryCard } from "@/features/home/components/CategoryCard";
import { listAllProducts } from "@/features/products/product.service";
import { categoryHref, type ShopProduct } from "@/features/products/products.data";

const categoryIcons: LucideIcon[] = [PackageOpen, Fish, Sparkles, Droplets];

export function HomePage() {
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

  const categories = useMemo(() => {
    const counts = products.reduce<Record<string, number>>((acc, product) => {
      acc[product.category] = (acc[product.category] ?? 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([title, count], index) => ({
        title,
        description: `${count} ${count === 1 ? "proizvod" : "proizvoda"} trenutno u ponudi.`,
        href: categoryHref(title),
        icon: categoryIcons[index % categoryIcons.length],
      }));
  }, [products]);

  const featuredProducts = useMemo(
    () => [...products].filter((product) => product.available).slice(0, 4),
    [products],
  );

  return (
    <>
      <section className="home-hero brand-pattern relative overflow-hidden border-b border-[var(--border)] bg-[var(--hero-bg)]">
        <div className="home-hero-orb" aria-hidden="true" />
        <Container className="relative grid min-h-[570px] items-center gap-12 py-16 lg:grid-cols-[1.02fr_.98fr] lg:py-20">
          <div className="relative z-10 max-w-[760px]">
            <div className="mb-5 flex items-center gap-3"><span className="h-px w-8 bg-brand-500" /><p className="text-xs font-extrabold uppercase tracking-[0.34em] text-brand-500 sm:text-sm">Angling Master</p></div>
            <h1 className="font-brand max-w-[760px] text-[clamp(3.5rem,8vw,7.2rem)] leading-[0.83] tracking-[-0.045em] text-[var(--text)]">Ribolov je način života.</h1>
            <p className="mt-7 max-w-[600px] text-base leading-7 text-[var(--text-muted)] sm:text-lg sm:leading-8">Oprema, mamci i dodaci za ribolovce koji biraju proverene proizvode, jednostavnu kupovinu i pouzdanu dostavu.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/proizvodi" className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-bold text-white transition hover:bg-brand-600">Pogledaj proizvode <ArrowRight size={18} /></Link>
              <Link to="/kategorije" className="inline-flex h-12 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alpha)] px-6 text-sm font-bold text-[var(--text)] backdrop-blur-sm transition hover:border-brand-500 hover:text-brand-500">Istraži kategorije <ChevronRight size={17} /></Link>
            </div>
            <div className="mt-10 grid max-w-[650px] gap-3 sm:grid-cols-3"><HeroPoint icon={Truck} label="Brza dostava" /><HeroPoint icon={ShieldCheck} label="Sigurna kupovina" /><HeroPoint icon={Fish} label="Za moderne ribolovce" /></div>
          </div>
          <div className="relative hidden min-h-[470px] lg:block">
            <div className="home-hero-media absolute inset-0 overflow-hidden rounded-[30px] border border-[var(--border)] bg-[var(--surface)] shadow-soft dark:shadow-soft-dark">
              <div className="absolute inset-0 brand-pattern" />
              <div className="absolute inset-0 grid place-items-center p-10 text-center"><div><span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface-alpha)] text-brand-500"><Fish size={30} strokeWidth={1.6} /></span><p className="mt-5 text-xs font-extrabold uppercase tracking-[0.26em] text-[var(--text-muted)]">Hero fotografija</p><p className="mx-auto mt-2 max-w-[280px] text-sm leading-6 text-[var(--text-muted)]">Ovde kasnije ubacujemo tvoju finalnu Angling Master lifestyle fotografiju.</p></div></div>
              <span className="absolute bottom-7 right-7 h-1 w-28 -skew-x-12 rounded-full bg-brand-500" />
            </div>
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container>
          <SectionHeading eyebrow="Ponuda" title="Sve za tvoj sledeći izlazak na vodu" description="Kategorije se sada čitaju iz stvarnih proizvoda koje uneseš kroz administraciju." action={{ label: "Sve kategorije", href: "/kategorije" }} />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {categories.map((category) => <CategoryCard key={category.title} {...category} />)}
            {!loading && !categories.length ? <EmptyCatalog /> : null}
          </div>
        </Container>
      </section>

      <section className="border-y border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20">
        <Container>
          <SectionHeading eyebrow="Izdvajamo" title="Proizvodi iz tvoje prodavnice" description="Cena, lager i naslov dolaze direktno iz backenda; naslovna fotografija dolazi iz product image storage-a." action={{ label: "Svi proizvodi", href: "/proizvodi" }} />
          <div className="mt-8">
            {loading ? <div className="grid min-h-[260px] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div> : featuredProducts.length ? <ProductGrid products={featuredProducts} /> : <EmptyCatalog />}
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container>
          <div className="brand-story brand-pattern relative overflow-hidden rounded-[28px] border border-[var(--border)] bg-[var(--surface)] px-6 py-10 shadow-soft dark:shadow-soft-dark sm:px-10 lg:grid lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-16 lg:px-14 lg:py-14">
            <div className="relative min-h-[280px] overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--surface-2)]"><div className="absolute inset-0 grid place-items-center px-8 text-center"><div><span className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-brand-500">Brand fotografija</span><p className="mt-3 max-w-[300px] text-sm leading-6 text-[var(--text-muted)]">Ovde ide tvoja lifestyle fotografija kada je pošalješ.</p></div></div></div>
            <div className="relative mt-9 lg:mt-0"><p className="text-xs font-extrabold uppercase tracking-[0.28em] text-brand-500">Od ribolovaca za ribolovce</p><h2 className="font-brand mt-3 max-w-[700px] text-4xl leading-[0.98] tracking-tight text-[var(--text)] sm:text-5xl lg:text-6xl">Oprema koja pripada istom svetu kao i tvoj ribolov.</h2><p className="mt-5 max-w-[630px] text-sm leading-7 text-[var(--text-muted)] sm:text-base">Frontend sada koristi stvaran katalog, lager, slike, naloge i porudžbine iz API-ja.</p><div className="mt-7 grid gap-3 sm:grid-cols-2">{["Katalog iz baze", "Stvarni lager i cene", "Prava korpa i porudžbine", "Admin za proizvode i slike"].map((item) => <div key={item} className="flex items-start gap-2.5 text-sm font-semibold text-[var(--text)]"><CircleCheck size={18} className="mt-0.5 shrink-0 text-brand-500" /><span>{item}</span></div>)}</div><Link to="/o-nama" className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-brand-500 transition hover:text-brand-600">Saznaj više o Angling Masteru <ArrowRight size={17} /></Link></div>
          </div>
        </Container>
      </section>
    </>
  );
}

type HeroPointProps = { icon: LucideIcon; label: string };
function HeroPoint({ icon: Icon, label }: HeroPointProps) { return <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-muted)] sm:text-sm"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-alpha)] text-brand-500"><Icon size={16} /></span><span>{label}</span></div>; }
type SectionHeadingProps = { eyebrow: string; title: string; description: string; action?: { label: string; href: string } };
function SectionHeading({ eyebrow, title, description, action }: SectionHeadingProps) { return <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div className="max-w-[760px]"><p className="text-xs font-extrabold uppercase tracking-[0.28em] text-brand-500">{eyebrow}</p><h2 className="font-brand mt-2 text-4xl leading-none tracking-tight text-[var(--text)] sm:text-5xl">{title}</h2><p className="mt-4 max-w-[680px] text-sm leading-7 text-[var(--text-muted)] sm:text-base">{description}</p></div>{action ? <Link to={action.href} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand-500 transition hover:text-brand-600">{action.label}<ArrowRight size={16} /></Link> : null}</div>; }
function EmptyCatalog() { return <div className="col-span-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><p className="font-brand text-2xl text-[var(--text)]">Katalog je trenutno prazan</p><p className="mt-2 text-sm text-[var(--text-muted)]">Dodaj proizvode kroz admin i pojaviće se ovde.</p></div>; }

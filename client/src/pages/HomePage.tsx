import { ArrowRight, ShieldCheck, Truck, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ProductGrid } from "@/components/common/ProductGrid";
import { Container } from "@/components/layout/Container";
import { CategoryCard } from "@/features/home/components/CategoryCard";
import { listAllProducts } from "@/features/products/product.service";
import { categoryHref, type ShopProduct } from "@/features/products/products.data";
import homeHeroLight from "@/assets/lifestyle/home-hero-light-optimized.webp";
import homeHeroDark from "@/assets/lifestyle/home-hero-dark-optimized.webp";
import { OfferBanner } from "@/components/common/OfferBanner";
import { BrandSignature } from "@/components/common/BrandSignature";
import { useTheme } from "@/hooks/useTheme";
import waftersCategoryLight from "@/assets/categories/wafters-light-optimized.webp";
import waftersCategoryDark from "@/assets/categories/wafters-dark-optimized.webp";
import additivesCategoryLight from "@/assets/categories/additives-light-optimized.webp";
import additivesCategoryDark from "@/assets/categories/additives-dark-optimized.webp";
import prihranaCategoryLight from "@/assets/categories/prihrana-light-optimized.webp";
import prihranaCategoryDark from "@/assets/categories/prihrana-dark-optimized.webp";
import kuvaneZitariceLight from "@/assets/categories/kuvane-zitarice-light-optimized.webp";
import kuvaneZitariceDark from "@/assets/categories/kuvane-zitarice-dark-optimized.webp";
import aromeAditiviLight from "@/assets/categories/arome-i-aditivi-light-optimized.webp";
import aromeAditiviDark from "@/assets/categories/arome-i-aditivi-dark-optimized.webp";

const representativeCategories: Array<{ title: string; href: string; backgroundLight?: string; backgroundDark?: string }> = [
  {
    title: "Primama",
    href: categoryHref("Primama"),
    backgroundLight: prihranaCategoryLight,
    backgroundDark: prihranaCategoryDark,
  },
  {
    title: "Wafters",
    href: categoryHref("Wafters"),
    backgroundLight: waftersCategoryLight,
    backgroundDark: waftersCategoryDark,
  },
  {
    title: "Kuvane žitarice",
    href: categoryHref("Kuvane žitarice"),
    backgroundLight: kuvaneZitariceLight,
    backgroundDark: kuvaneZitariceDark,
  },
  {
    title: "Aktivatori",
    href: categoryHref("Aktivatori"),
    backgroundLight: additivesCategoryLight,
    backgroundDark: additivesCategoryDark,
  },
  {
    title: "Arome i aditivi",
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

  const featuredProducts = useMemo(() => {
    const curated = products
      .filter((product) => product.isFeatured)
      .sort((a, b) => a.featuredSortOrder - b.featuredSortOrder || a.id - b.id)
      .slice(0, 6);

    const source = curated.length > 0
      ? curated
      : products.filter((product) => product.available).slice(0, 6);

    // A featured-only image is intentionally scoped to this section. It never
    // becomes a product cover/gallery image elsewhere in the storefront.
    return source.map((product) => product.featuredImage
      ? {
          ...product,
          coverLight: product.featuredImage,
          coverDark: product.featuredImage,
          images: [product.featuredImage],
        }
      : product);
  }, [products]);

  return (
    <div className="home-page">
      <section className="home-hero">
        <img
          src={theme === "dark" ? homeHeroDark : homeHeroLight}
          alt=""
          aria-hidden="true"
          className="home-hero-photo"
          width={2048}
          height={555}
          fetchPriority="high"
          decoding="async"
        />
        <Container className="home-hero-content">
          <div className="home-hero-copy">
            <p className="section-eyebrow">VIŠE OD RIBOLOVA</p>
            <h1 className="font-brand">Strast koja<br /><span>povezuje.</span></h1>
            <p className="home-hero-description">Kvalitetna prihrana, mamci i oprema.<br />Za svaki izlazak na vodu.</p>
            <div className="home-hero-actions">
              <Link to="/proizvodi" className="store-primary-link">Pogledaj proizvode <ArrowRight size={17} /></Link>
              <Link to="/o-nama" className="store-secondary-link">Naša priča</Link>
            </div>
            <div className="home-hero-benefits">
              <span><ShieldCheck />Proveren kvalitet</span>
              <span><Truck />Brza dostava</span>
              <span><Trophy />Za prave ribolovce</span>
            </div>
          </div>
          <BrandSignature className="home-hero-signature" />
        </Container>
      </section>
      <section id="kategorije" className="home-categories storefront-section brand-pattern">
        <Container>
          <SectionHeading eyebrow="Kategorije" title="Sve za uspešan ribolov" description="Pronađi pravi izbor za svoju sledeću sesiju na vodi." action={{label:"Sve kategorije",href:"/proizvodi"}} />
          <div className="home-categories-grid">
            {representativeCategories.map(category => <CategoryCard key={category.title} {...category} />)}
          </div>
        </Container>
      </section>
      <section className="home-featured storefront-section brand-pattern">
        <Container>
          <SectionHeading eyebrow="Izdvojeni proizvodi" title="Izbor za pravi ribolov" description="Aktuelna ponuda Angling Master proizvoda." action={{label:"Svi proizvodi",href:"/proizvodi"}} />
          <div className="home-products-grid">
            {loading ? <div role="status" className="grid min-h-[240px] place-items-center"><span className="sr-only">Učitavanje proizvoda</span><div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></div> : featuredProducts.length ? <ProductGrid products={featuredProducts} /> : <EmptyCatalog />}
          </div>
          <OfferBanner />
        </Container>
      </section>
    </div>
  );
}

type SectionHeadingProps = { eyebrow: string; title: string; description: string; action?: { label: string; href: string } };
function SectionHeading({ eyebrow, title, description, action }: SectionHeadingProps) {
  return (
    <div className="store-section-heading">
      <div className="max-w-[760px]">
        <p className="text-xs font-extrabold uppercase tracking-[0.28em] text-brand-500">{eyebrow}</p>
        <h2 className="font-brand mt-2 text-[2.2rem] leading-[0.92] text-[var(--text)] sm:text-[2.75rem]">{title}</h2>
        <p className="mt-0.5 max-w-[680px] text-sm leading-7 text-[var(--text-muted)] sm:text-base">{description}</p>
      </div>
      {action ? (
        <Link to={action.href} className="inline-flex shrink-0 items-center gap-1.5 pb-0.5 text-sm font-bold text-brand-500 transition hover:text-brand-600">
          {action.label}<ArrowRight size={16} />
        </Link>
      ) : null}
    </div>
  );
}
function EmptyCatalog() { return <div className="col-span-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center"><p className="font-brand text-2xl text-[var(--text)]">Ponuda se trenutno ažurira</p><p className="mt-2 text-sm text-[var(--text-muted)]">Proizvodi će uskoro ponovo biti dostupni.</p></div>; }

import { Maximize2, Minus, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ProductCard } from "@/components/common/ProductCard";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { Select } from "@/components/ui/Select";
import { useCartStore } from "@/features/cart/cart.store";
import { getProduct, listProductsByCategory, productErrorMessage } from "@/features/products/product.service";
import type { ShopProduct } from "@/features/products/products.data";
import { categoryHref, subcategoryHref, subcategoryKey, extractSizeFromProductName, productNameForVariant, variantLabel } from "@/features/products/products.data";
import { WishlistButton } from "@/features/wishlist/WishlistButton";
import { useTheme } from "@/hooks/useTheme";
import { formatPrice } from "@/utils/formatPrice";
import nButyricDescriptionImage from "@/assets/product-details/premium-wafters-n-butyric-description.png";
import primamaDescriptionImage from "@/assets/product-details/primama-description-promo.webp";
import boostedLiquidDescriptionImage from "@/assets/product-details/boosted-liquid-description-promo.webp";
import megapack5000DescriptionImage from "@/assets/product-details/megapack-5000-description-promo.webp";
import redAromaDescriptionImage from "@/assets/product-details/red-aroma-description-promo.webp";
import greenAromaDescriptionImage from "@/assets/product-details/green-aroma-description-promo.webp";
import yellowWaftersDescriptionImage from "@/assets/product-details/yellow-wafters-description-promo.webp";
import redWaftersDescriptionImage from "@/assets/product-details/red-wafters-description-promo.webp";
import pineappleOctopusDescriptionImage from "@/assets/product-details/pineapple-octopus-description-promo.webp";
import seceracPineappleVanillaDescriptionImage from "@/assets/product-details/secerac-pineapple-vanilla-description-promo.webp";
import waftersDescriptionPromoImage from "@/assets/product-details/wafters-description-promo.png";
import FEED_ACTIVATOR_LIQUID_GOTHIC_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/feed-activator-liquid-gothic-description-promo.webp";
import BOOSTED_CHEESE_VANILA_ONION_PINEAPPLE_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/boosted-cheese-vanila-onion-pineapple-description-promo.webp";
import BOOSTED_MUSSEL_HONEY_MANGO_GOTHIC_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/boosted-mussel-honey-mango-gothic-description-promo.webp";
import RED_BLOODLINE_GOTHIC_STRAWBERRY_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/red-bloodline-gothic-strawberry-description-promo.webp";
import WHITE_CHOCOLATE_GARLIC_N_BUTYRIC_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/white-chocolate-garlic-n-butyric-description-promo.webp";
import PURPLE_SQUID_OCTOPUS_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/purple-squid-octopus-description-promo.webp";
import YELLOW_BLOODLINE_GOLD_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/yellow-bloodline-gold-description-promo.webp";
import WAFTERS_PINEAPPLE_CHEESE_BANANA_CORN_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/wafters-pineapple-cheese-banana-corn-description-promo.webp";
import PREMIUM_WAFTERS_GARLIC_WHITE_CHOCOLATE_N_BUTYRIC_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/premium-wafters-garlic-white-chocolate-n-butyric-description-promo.webp";
import ORANGE_SMOKEBALL_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/orange-smokeball-premium-wafters-description-promo.webp";
import RED_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/red-premium-wafters-description-promo.webp";
import BROWN_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/brown-premium-wafters-description-promo.webp";
import GREEN_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/green-premium-wafters-description-promo.webp";
import PINK_PREMIUM_WAFTERS_10MM_DESCRIPTION_PROMO_IMAGE from "@/assets/product-details/pink-premium-wafters-10mm-description-promo.webp";

import { WholesalePackBuilder } from "@/features/wholesale/WholesalePackBuilder";
import { getProductsByIds } from "@/features/products/product.service";

const WAFTER_DESCRIPTION_10MM = `Wafter 10 mm je pažljivo balansiran mamac koji omogućava prirodnu i izuzetno efikasnu prezentaciju na dnu. Njegova kontrolisana plovnost rasterećuje težinu udice, pa riba lakše usisava mamac, što može doprineti sigurnijoj realizaciji ugriza. Prečnik od 10 mm predstavlja odličan izbor kada želite nešto uočljiviji zalogaj, a da pritom zadržite diskretnu i prirodnu prezentaciju. Pogodan je za ribolov šarana, babuške i drugih šaranskih vrsta, kako na komercijalnim vodama, tako i na jezerima i rekama. Wafter se može koristiti na dlaci, bait spike-u ili drugim savremenim montažama, a posebno dobre rezultate pruža u method feeder i feeder ribolovu. Njegova veličina i balans čine ga odličnim izborom za ribolovce koji traže pouzdan mamac za različite uslove na vodi.`;

const WAFTER_DESCRIPTION_8MM = `Wafter 8 mm je odličan izbor za ribolovce koji žele prirodnu prezentaciju mamca i bržu reakciju ribe. Njegova balansirana plovnost smanjuje težinu udice, omogućavajući mamcu da se lagano podigne i ponaša prirodno prilikom hranjenja ribe. Dimenzija od 8 mm posebno je pogodna kada je riba oprezna ili kada manji mamci daju bolje rezultate. Idealan je za method feeder i klasičan feeder ribolov, kako na komercijalnim vodama, tako i na jezerima i rekama. Kompaktan, atraktivan i jednostavan za korišćenje, Wafter 8 mm je odličan izbor za šarana, babušku, deveriku i druge vrste bele ribe. Postavite ga na dlaku ili bait spike i spremni ste za efikasnu prezentaciju direktno na hranilištu.`;


type RecentProductCard = {
  id: number;
  name: string;
  sku: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  href: string;
  images: string[];
  coverLight: string | null;
  coverDark: string | null;
  available: boolean;
  stock: number;
  variants: Array<{ id: number }>;
};

const RECENT_PRODUCTS_STORAGE_KEY = "anglingmaster:recent-products:v1";
const RECENT_PRODUCTS_LIMIT = 6;

function toRecentProductCard(product: ShopProduct): RecentProductCard {
  return {
    id: product.id,
    name: product.name,
    sku: product.sku,
    price: product.price,
    originalPrice: product.originalPrice,
    discountPercent: product.discountPercent,
    href: product.href,
    images: product.images,
    coverLight: product.coverLight,
    coverDark: product.coverDark,
    available: product.available,
    stock: product.stock,
    variants: product.variants.map((variant) => ({ id: variant.id })),
  };
}

function readRecentlyViewedProducts(): number[] {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_PRODUCTS_STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.map(x => typeof x === "number" ? x : x?.id).filter(x => Number.isSafeInteger(x) && x > 0).slice(0, RECENT_PRODUCTS_LIMIT + 1) : [];
  } catch { return []; }
}
function saveRecentlyViewedProducts(ids: number[]) {
  try { localStorage.setItem(RECENT_PRODUCTS_STORAGE_KEY, JSON.stringify(ids)); } catch { /* Browsing remains usable. */ }
}

export function ProductDetailsPage() {
  const { theme } = useTheme();
  const { slug = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const productId = Number(slug);
  const [product, setProduct] = useState<ShopProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ShopProduct[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentProductCard[]>([]);

  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    if (!Number.isInteger(productId) || productId <= 0) {
      setLoading(false);
      setProduct(null);
      setError("Proizvod nije pronađen.");
      return;
    }
    setLoading(true);
    setError(null);
    getProduct(productId, controller.signal)
      .then((result) => {
        if (!active) return;
        setProduct(result);
        setActiveImage(0);
        setQuantity(1);
        // The base product remains the default option. Extra variants are selected explicitly.
        setSelectedVariantId(null);
      })
      .catch((reason) => active && setError(productErrorMessage(reason)))
      .finally(() => active && setLoading(false));
    return () => { active = false; controller.abort(); };
  }, [productId]);

  useEffect(() => {
    if (!product) {
      setRecentlyViewed([]);
      return;
    }

    const controller = new AbortController();
    const previousIds = readRecentlyViewedProducts().filter(id => id !== product.id).slice(0, RECENT_PRODUCTS_LIMIT);
    saveRecentlyViewedProducts([product.id, ...previousIds]);
    void getProductsByIds(previousIds, controller.signal).then(result => {
      if (!controller.signal.aborted) setRecentlyViewed(result.map(toRecentProductCard));
    }).catch(() => { if (!controller.signal.aborted) setRecentlyViewed([]); });
    return () => controller.abort();
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const requested = Number(searchParams.get("variant"));
    const exists = Number.isInteger(requested) && product.variants.some((variant) => variant.id === requested);
    setSelectedVariantId(exists ? requested : null);
    setQuantity(1);
  }, [product?.id, product?.variants, searchParams]);

  const relatedCategory = useMemo(() => {
    if (!product) return null;
    const primaryCategory = product.category.trim();
    return product.categories.find((category) => category.trim() !== primaryCategory) ?? null;
  }, [product]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    if (!product || !relatedCategory) {
      setRelatedProducts([]);
      return () => { active = false; controller.abort(); };
    }

    listProductsByCategory(relatedCategory, controller.signal)
      .then((products) => {
        if (!active) return;
        setRelatedProducts(products.filter((item) => item.id !== product.id).slice(0, 6));
      })
      .catch(() => active && setRelatedProducts([]));

    return () => { active = false; controller.abort(); };
  }, [product?.id, relatedCategory]);

  const gallery = useMemo(() => {
    if (!product) return [];

    const themedCover = theme === "dark"
      ? product.coverDark ?? product.coverLight
      : product.coverLight ?? product.coverDark;
    const themedGallery = theme === "dark" ? product.galleryDark : product.galleryLight;

    return Array.from(new Set([themedCover, ...themedGallery].filter((src): src is string => Boolean(src))));
  }, [product, theme]);

  useEffect(() => {
    setActiveImage(0);
  }, [theme, product?.id]);

  const activeSrc = gallery[activeImage]
    ?? (theme === "dark" ? product?.coverDark ?? product?.coverLight : product?.coverLight ?? product?.coverDark)
    ?? product?.image
    ?? null;

  if (loading) return <Container className="grid min-h-[540px] place-items-center"><div className="h-11 w-11 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" /></Container>;
  if (!product || error) return <ProductNotFound message={error ?? "Proizvod nije pronađen."} />;

  const selectedVariant = product.variants.find((variant) => variant.id === selectedVariantId) ?? null;
  const hasVariants = product.variants.length > 0;
  const baseSize = extractSizeFromProductName(product.name);
  const baseLabel = baseSize ?? "Osnovna varijanta";
  const currentPrice = product.customerType === "wholesale" ? product.price : selectedVariant?.price ?? product.basePrice;
  const currentOriginalPrice = selectedVariant?.originalPrice ?? product.originalPrice;
  const hasDiscount = product.discountPercent > 0 && currentOriginalPrice > currentPrice;
  const currentStock = selectedVariant?.stock ?? product.baseStock;
  const currentSku = selectedVariant?.sku ?? product.sku;
  const currentName = productNameForVariant(product.name, selectedVariant);
  const isAvailable = currentStock > 0;

  const normalizedProductName = product.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const normalizedCurrentName = currentName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const normalizedCategories = product.categories.map((category) => category.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
  const isPrimamaProduct = normalizedCategories.includes("primama");
  const isAmSecerac = normalizedProductName.includes("AM SECERAC");
  const isSweetMethodCloudProduct = normalizedCurrentName.includes("SWEET METHOD CLOUD")
    || normalizedCategories.includes("sweet method cloud");
  const isWaftersProduct = !isSweetMethodCloudProduct
    && (normalizedCurrentName.includes("WAFTERS") || normalizedCategories.includes("wafters"));
  const resolvedSize = (selectedVariant?.size ?? baseSize ?? "").toUpperCase().replace(/\s+/g, "");
  const isWafters10mm = isWaftersProduct && (resolvedSize === "10MM" || /\b10\s*MM\b/i.test(currentName));
  const isWafters8mm = isWaftersProduct && (resolvedSize === "8MM" || /\b8\s*MM\b/i.test(currentName));
  const detailedDescription = isWafters10mm
    ? WAFTER_DESCRIPTION_10MM
    : isWafters8mm
      ? WAFTER_DESCRIPTION_8MM
      : product.description?.trim() ?? "";
  const shortOverview = product.shortDescription?.trim()
    || (detailedDescription
      ? `${detailedDescription.slice(0, 220)}${detailedDescription.length > 220 ? "…" : ""}`
      : "");

  const boostedLiquidDescriptionNames = new Set([
    "AM BOOSTED LIQUID - ONION 250ML",
    "AM BOOSTED LIQUID - VANILA 250ML",
    "AM BOOSTED LIQUID - PINEAPPLE 250ML",
    "AM BOOSTED LIQUID - HONEY 250ML",
  ]);
  const usesBoostedLiquidDescriptionImage = boostedLiquidDescriptionNames.has(normalizedProductName);
  const usesMegapack5000DescriptionImage = normalizedProductName.includes("AM MEGAPACK 5000");
  const redAromaDescriptionNames = new Set([
    "AM BOOSTED LIQUID - STRAWBERRY 250ML",
    "AM BOOSTED LIQUID - MANGO 250ML",
    "AM BLOODLINE ATTRACTOR - JUNGLE 60ML",
    "AM BLOODLINE ATTRACTOR - WIDOW 60ML",
    "AM SWEET METHOD CLOUD SPREJEVI - RED 50ML",
  ]);
  const usesRedAromaDescriptionImage = redAromaDescriptionNames.has(normalizedProductName);
  const greenAromaDescriptionNames = new Set([
    "AM BLOODLINE ATTRACTOR - MONSTER 60ML",
    "AM PRELIVACI GOTHIC - MONSTER CRAB 60ML",
    "AM SWEET METHOD CLOUD SPREJEVI - GREEN 50ML",
  ]);
  const usesGreenAromaDescriptionImage = greenAromaDescriptionNames.has(normalizedProductName);
  const yellowWaftersDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - TIGER NUT 8MM",
    "AM PREMIUM WAFTERS - LEMON 8MM",
    "AM PREMIUM WAFTERS - MELON 10MM",
    "AM SMOKE BALL WAFTERS - SALTED CARAMEL 8MM",
    "AM PREMIUM WAFTERS - CORN 10MM",
    "AM SMOKE BALL WAFTERS - PINEAPPLE BANANA 8MM",
    "AM SMOKE BALL WAFTERS - HONEY TIGER NUTS 8MM",
    "AM PREMIUM WAFTERS - OCTOPUS 10MM",
    "AM PREMIUM WAFTERS - BANANA 10MM",
    "AM PREMIUM WAFTERS - PINEAPPLE 10MM",
  ]);
  const usesYellowWaftersDescriptionImage = yellowWaftersDescriptionNames.has(normalizedProductName);
  const redWaftersDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - TUNA 8MM",
    "AM PREMIUM WAFTERS - MINT PUNCH 8MM",
    "AM PREMIUM WAFTERS - STRAWBERRY 10MM",
  ]);
  const usesRedWaftersDescriptionImage = redWaftersDescriptionNames.has(normalizedProductName);
  const pineappleOctopusDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - PINEAPPLE 10MM",
    "AM PREMIUM WAFTERS - OCTOPUS 10MM",
  ]);
  const usesPineappleOctopusDescriptionImage = pineappleOctopusDescriptionNames.has(normalizedProductName);
  const seceracPineappleVanillaDescriptionNames = new Set([
    "AM SECERAC - PINEAPPLE 220ML",
    "AM SECERAC - VANILLA 220ML",
  ]);
  const usesSeceracPineappleVanillaDescriptionImage =
    seceracPineappleVanillaDescriptionNames.has(normalizedProductName);
  const feedActivatorLiquidGothicDescriptionNames = new Set([
    "AM FEEDER ACTIVATOR - CARP&CARASSIO 250ML",
    "AM FEEDER ACTIVATOR - BREAM&ROACH 250ML",
    "AM FEEDER ACTIVATOR - BARBELL 250ML",
    "AM FEEDER ACTIVATOR - BARBEL 250ML",
    "AM BOOSTED LIQUID - WALNUT 250ML",
    "AM PRELIVACI GOTHIC - TIGERNUTS 60ML",
  ]);
  const usesFeedActivatorLiquidGothicDescriptionImage =
    feedActivatorLiquidGothicDescriptionNames.has(normalizedProductName);

  const boostedCheeseVanilaOnionPineappleDescriptionNames = new Set([
    "AM BOOSTED LIQUID - CHEESE 250ML",
    "AM BOOSTED LIQUID - VANILA 250ML",
    "AM BOOSTED LIQUID - ONION 250ML",
    "AM PRELIVACI GOTHIC - PINEAPPLE N-BUTYRIC 60ML",
    "AM PRELIVACI GOTHIC - PINEAPPLE N BUTYRIC 60ML",
    "AM BOOSTED LIQUID - PINEAPPLE 250ML",
  ]);
  const usesBoostedCheeseVanilaOnionPineappleDescriptionImage =
    boostedCheeseVanilaOnionPineappleDescriptionNames.has(normalizedProductName);

  const boostedMusselHoneyMangoGothicDescriptionNames = new Set([
    "AM BOOSTED LIQUID - MUSSEL 250ML",
    "AM BOOSTED LIQUID - HONEY 250ML",
    "AM BOOSTED LIQUID - MANGO 250ML",
    "AM PRELIVACI GOTHIC - MANGO 60ML",
    "AM PRELIVACI GOTHIC - CINNAMON ORANGE 60ML",
    "M PRELIVACI GOTHIC - CINNAMON ORANGE 60ML",
  ]);
  const usesBoostedMusselHoneyMangoGothicDescriptionImage =
    boostedMusselHoneyMangoGothicDescriptionNames.has(normalizedProductName)
    || (normalizedProductName.includes("PRELIVACI GOTHIC")
      && normalizedProductName.includes("CINNAMON ORANGE"));

  const redBloodlineGothicStrawberryDescriptionNames = new Set([
    "AM BLOODLINE ATTRACTOR - WIDOW 60ML",
    "AM BLOODLINE ATTRACTOR - JUNGLE 60ML",
    "AM PRELIVACI GOTHIC - RED FRUIT 60ML",
    "AM BOOSTED LIQUID - STRAWBERRY 250ML",
  ]);
  const usesRedBloodlineGothicStrawberryDescriptionImage =
    redBloodlineGothicStrawberryDescriptionNames.has(normalizedProductName);

  const whiteChocolateGarlicNButyricDescriptionNames = new Set([
    "AM BOOSTED LIQUID - WHITE CHOCOLATE 250ML",
    "AM PRELIVACI GOTHIC - GARLIC 60ML",
    "AM PRELIVACI GOTHIC - N-BUTYRIC 60ML",
    "AM PRELIVACI GOTHIC - N BUTYRIC 60ML",
  ]);
  const usesWhiteChocolateGarlicNButyricDescriptionImage =
    whiteChocolateGarlicNButyricDescriptionNames.has(normalizedProductName);

  const yellowBloodlineGoldDescriptionNames = new Set([
    "AM BLOODLINE ATTRACTOR - GOLD 60ML",
  ]);
  const usesYellowBloodlineGoldDescriptionImage =
    yellowBloodlineGoldDescriptionNames.has(normalizedProductName)
    || normalizedProductName.includes("BLOODLINE ATTRACTOR - GOLD");

  const purpleSquidOctopusDescriptionNames = new Set([
    "AM PRELIVACI GOTHIC - SQUID OCTOPUS 60ML",
  ]);
  const usesPurpleSquidOctopusDescriptionImage =
    purpleSquidOctopusDescriptionNames.has(normalizedProductName)
    || (normalizedProductName.includes("PRELIVACI GOTHIC")
      && normalizedProductName.includes("SQUID OCTOPUS"));

  const waftersPineappleCheeseBananaCornDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - PINEAPPLE N-BUTRYIC 10MM",
    "AM PREMIUM WAFTERS - PINEAPPLE N-BUTYRIC 10MM",
    "AM PREMIUM WAFTERS - CHEESE 8MM",
    "AM PREMIUM WAFTERS - BANANA 8MM",
    "AM PREMIUM WAFTERS - CORN 8MM",
    "AM PREMIUM WAFTERS - PINEAPPLE 8MM",
    "AM PREMIUM WAFTERS - OCTOPUS 8MM",
    "AM PREMIUM WAFTERS - LEMON 8MM",
    "AM PREMIUM WAFTERS - MELON 10MM",
    "AM PREMIUM WAFTERS - CORN 10MM",
    "AM PREMIUM WAFTERS - OCTOPUS 10MM",
    "AM PREMIUM WAFTERS - PINEAPPLE 10MM",
  ]);
  const usesWaftersPineappleCheeseBananaCornDescriptionImage =
    waftersPineappleCheeseBananaCornDescriptionNames.has(normalizedProductName);

  const redPremiumWaftersDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - KRILL 8MM",
    "AM PREMIUM WAFTERS - STRAWBERRY 8MM",
    "AM PREMIUM WAFTERS - MULBERRY 8MM",
    "AM PREMIUM WAFTERS - M1 8MM",
    "AM PREMIUM WAFTERS - CHERRY 8MM",
    "AM PREMIUM WAFTERS - APRICOT 8MM",
    "AM PREMIUM WAFTERS - CHOCO CHERRY 8MM",
    "AM PREMIUM WAFTERS - TUNA 8MM",
    "AM PREMIUM WAFTERS - STRAWBERRY 10MM",
  ]);
  const usesRedPremiumWaftersDescriptionImage =
    redPremiumWaftersDescriptionNames.has(normalizedProductName);

  const brownPremiumWaftersDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - CHOCO ORANGE 8MM",
    "AM PREMIUM WAFTERS - NJARI 8MM",
    "AM PREMIUM WAFTERS - SALTED CARAMEL 8MM",
    "AM PREMIUM WAFTERS - LIVER 8MM",
    "AM PREMIUM WAFTERS - ALMOND GARLIC 8MM",
    "AM PREMIUM WAFTERS - BISCUIT 8MM",
    "AM PREMIUM WAFTERS - ALMOND 8MM",
  ]);
  const usesBrownPremiumWaftersDescriptionImage =
    brownPremiumWaftersDescriptionNames.has(normalizedProductName);

  const naturalAromaWaftersDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - GARLIC 8MM",
    "AM PREMIUM WAFTERS - GARLIC N-BUTYRIC 8MM",
    "AM PREMIUM WAFTERS - GARLIC N BUTYRIC 8MM",
    "AM PREMIUM WAFTERS - YOGURT 8MM",
    "AM PREMIUM WAFTERS - WHITE CHOCOLATE 8MM",
    "AM PREMIUM WAFTERS - GARLIC 10MM",
    "AM PREMIUM WAFTERS - WHITE CHOCOLATE 10MM",
    "AM PREMIUM WAFTERS - N BUTYRIC 8MM",
    "AM PREMIUM WAFTERS - N-BUTYRIC 8MM",
    "AM PREMIUM WAFTERS - N BUTYRIC 10MM",
    "AM PREMIUM WAFTERS - N-BUTYRIC 10MM",
  ]);
  const usesNaturalAromaWaftersDescriptionImage = naturalAromaWaftersDescriptionNames.has(normalizedCurrentName);

  const orangeSmokeballPremiumWaftersDescriptionNames = new Set([
    "AM SMOKE BALL WAFTERS - CHILLI PEACH 8MM",
    "AM SMOKE BALL WAFTERS - MANGO PAPAYA 8MM",
    "AM PREMIUM WAFTERS - CHOCO ORANGE 10MM",
    "AM PREMIUM WAFTERS - MANGO N-BUTYRIC 10MM",
    "AM PREMIUM WAFTERS - MANGO N BUTYRIC 10MM",
    "AM PREMIUM WAFTERS - CINNAMON ORANGE 10MM",
    "AM PREMIUM WAFTERS - MANGO 10MM",
    "AM PREMIUM WAFTERS - PEACH 8MM",
    "AM PREMIUM WAFTERS - HONEY 10MM",
    "AM PREMIUM WAFTERS - MANGO 8MM",
    "AM PREMIUM WAFTERS - PAPAYA 8MM",
    "AM PREMIUM WAFTERS - PEACH SQUID 8MM",
    "AM PREMIUM WAFTERS - ORANGE 8MM",
    "AM PREMIUM WAFTERS - HONEY 8MM",
    "AM PREMIUM WAFTERS - MANGO N-BUTYRIC 8MM",
    "AM PREMIUM WAFTERS - MANGO N BUTYRIC 8MM",
    "AM PREMIUM WAFTERS - CINNAMON ORANGE 8MM",
  ]);
  const usesOrangeSmokeballPremiumWaftersDescriptionImage =
    orangeSmokeballPremiumWaftersDescriptionNames.has(normalizedProductName);

  const greenPremiumWaftersDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - 8MM",
    "AM PREMIUM WAFTERS - KIWI 8MM",
    "AM PREMIUM WAFTERS - MARZIPAN 8MM",
    "AM PREMIUM WAFTERS - MINT PUNCH 8MM",
    "AM PREMIUM WAFTERS - HONEY SCOPEX 8MM",
    "AM PREMIUM WAFTERS - BANANA 10MM",
  ]);
  const usesGreenPremiumWaftersDescriptionImage =
    greenPremiumWaftersDescriptionNames.has(normalizedProductName);

  const pinkPremiumWafters10mmDescriptionNames = new Set([
    "AM PREMIUM WAFTERS - STRAWBERRY 10MM",
    "AM PREMIUM WAFTERS - M1 10MM",
    "AM PREMIUM WAFTERS - KRILL 10MM",
  ]);
  const usesPinkPremiumWafters10mmDescriptionImage =
    pinkPremiumWafters10mmDescriptionNames.has(normalizedProductName);

  const descriptionPromoImage = usesPinkPremiumWafters10mmDescriptionImage
    ? PINK_PREMIUM_WAFTERS_10MM_DESCRIPTION_PROMO_IMAGE
    : usesGreenPremiumWaftersDescriptionImage
      ? GREEN_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE
    : usesYellowBloodlineGoldDescriptionImage
    ? YELLOW_BLOODLINE_GOLD_DESCRIPTION_PROMO_IMAGE
    : usesPurpleSquidOctopusDescriptionImage
      ? PURPLE_SQUID_OCTOPUS_DESCRIPTION_PROMO_IMAGE
    : usesWhiteChocolateGarlicNButyricDescriptionImage
      ? WHITE_CHOCOLATE_GARLIC_N_BUTYRIC_DESCRIPTION_PROMO_IMAGE
      : usesRedBloodlineGothicStrawberryDescriptionImage
        ? RED_BLOODLINE_GOTHIC_STRAWBERRY_DESCRIPTION_PROMO_IMAGE
        : usesBoostedMusselHoneyMangoGothicDescriptionImage
          ? BOOSTED_MUSSEL_HONEY_MANGO_GOTHIC_DESCRIPTION_PROMO_IMAGE
          : usesBoostedCheeseVanilaOnionPineappleDescriptionImage
      ? BOOSTED_CHEESE_VANILA_ONION_PINEAPPLE_DESCRIPTION_PROMO_IMAGE
      : usesFeedActivatorLiquidGothicDescriptionImage
        ? FEED_ACTIVATOR_LIQUID_GOTHIC_DESCRIPTION_PROMO_IMAGE
        : usesWaftersPineappleCheeseBananaCornDescriptionImage
          ? WAFTERS_PINEAPPLE_CHEESE_BANANA_CORN_DESCRIPTION_PROMO_IMAGE
          : usesOrangeSmokeballPremiumWaftersDescriptionImage
            ? ORANGE_SMOKEBALL_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE
            : usesRedPremiumWaftersDescriptionImage
              ? RED_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE
              : usesBrownPremiumWaftersDescriptionImage
                ? BROWN_PREMIUM_WAFTERS_DESCRIPTION_PROMO_IMAGE
                : usesNaturalAromaWaftersDescriptionImage
                  ? PREMIUM_WAFTERS_GARLIC_WHITE_CHOCOLATE_N_BUTYRIC_DESCRIPTION_PROMO_IMAGE
                  : isWaftersProduct
    ? waftersDescriptionPromoImage
    : usesSeceracPineappleVanillaDescriptionImage
      ? seceracPineappleVanillaDescriptionImage
      : usesPineappleOctopusDescriptionImage
        ? pineappleOctopusDescriptionImage
        : usesRedWaftersDescriptionImage
          ? redWaftersDescriptionImage
          : usesYellowWaftersDescriptionImage
            ? yellowWaftersDescriptionImage
            : usesGreenAromaDescriptionImage
              ? greenAromaDescriptionImage
              : usesRedAromaDescriptionImage
                ? redAromaDescriptionImage
                : usesBoostedLiquidDescriptionImage
                  ? boostedLiquidDescriptionImage
                  : usesMegapack5000DescriptionImage
                    ? megapack5000DescriptionImage
                    : isPrimamaProduct && !isAmSecerac
                      ? primamaDescriptionImage
                      : null;

  const selectVariant = (value: string) => {
    if (value === "base") {
      setSelectedVariantId(null);
      setSearchParams({}, { replace: true });
    } else {
      const variantId = Number(value);
      if (!Number.isInteger(variantId)) return;
      setSelectedVariantId(variantId);
      setSearchParams({ variant: String(variantId) }, { replace: true });
    }
    setQuantity(1);
  };

  return (
    <div className="product-detail-page">
      <Container className="py-5 sm:py-6">
        <Breadcrumbs items={[
          { label: "Početna", href: "/" },
          { label: "Proizvodi", href: "/proizvodi" },
          { label: product.category, href: categoryHref(product.category) },
          { label: currentName },
        ]} />
      </Container>

      <Container className="pb-10 sm:pb-12 lg:pb-14">
        <section className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,620px)_minmax(380px,1fr)] lg:justify-center lg:gap-8 xl:gap-10">
            <div className="min-w-0">
              <div className={gallery.length > 1 ? "grid gap-3 sm:grid-cols-[76px_minmax(0,1fr)] sm:gap-4" : "grid"}>
                {gallery.length > 1 ? (
                  <div className="order-2 flex gap-2 overflow-x-auto pt-3 sm:order-1 sm:flex-col sm:overflow-y-auto sm:overflow-x-visible sm:pt-0">
                    {gallery.map((src, index) => (
                      <button
                        key={`${src}-${index}`}
                        type="button"
                        onClick={() => setActiveImage(index)}
                        className={`relative h-[68px] w-[68px] flex-none overflow-hidden rounded-xl border bg-transparent transition sm:h-[76px] sm:w-[76px] ${activeImage === index ? "border-brand-500 ring-1 ring-brand-500/80" : "border-[var(--border)] hover:border-brand-500/60"}`}
                        aria-label={`Fotografija ${index + 1}`}
                      >
                        <img src={src} alt="" className="block h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="order-1 min-w-0 sm:order-2">
                  <div className="relative mx-auto w-full max-w-[540px] overflow-hidden rounded-[6px]">
                    {activeSrc ? (
                      <img src={activeSrc} alt={currentName} className="block h-auto w-full" />
                    ) : (
                      <div className="product-image-placeholder grid aspect-[4/3] w-full place-items-center rounded-[6px] border border-[var(--border)]">
                        <span className="font-brand text-7xl text-[var(--text)]/45">AM</span>
                      </div>
                    )}
                    {activeSrc ? <a href={activeSrc} target="_blank" rel="noreferrer" className="absolute bottom-3 right-3 z-20 grid h-9 w-9 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-alpha)] text-[var(--text)] backdrop-blur-sm transition hover:border-brand-500 hover:text-brand-500" aria-label="Otvori sliku u punoj veličini"><Maximize2 size={16} /></a> : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex min-h-0 flex-col px-1 py-2 sm:px-2 sm:py-3 lg:px-0 lg:py-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap gap-2">{product.categories.map((category) => <Link key={category} to={categoryHref(category)} className="inline-flex rounded border border-brand-500/45 bg-brand-500/8 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">{category}</Link>)}{product.subcategories.map(item => <Link key={subcategoryKey(item)} to={subcategoryHref(item)} className="inline-flex rounded border border-[var(--border)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-muted)]">{item.category} → {item.name}</Link>)}</div>
                  <h1 className="font-brand mt-3 text-3xl leading-[0.98] text-[var(--text)] sm:text-4xl lg:text-[2.65rem]">{currentName}</h1>
                </div>
                <WishlistButton productId={product.id} name={product.name} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <span className={isAvailable ? "font-black uppercase text-[#43d96b]" : "font-bold text-rose-500"}>{isAvailable ? "● NA STANJU" : "● Nije na stanju"}</span>
                <span className="text-[var(--text-muted)]">SKU: {currentSku}</span>
              </div>

              <div className="mt-5 flex flex-wrap items-end gap-3">
                <p
                  className="text-3xl leading-none text-[var(--text)] sm:text-4xl"
                  style={{ fontFamily: '"Manifold CF Heavy", "Manifold CF", "Arial Black", sans-serif', fontWeight: 900 }}
                >
                  {formatPrice(currentPrice)}
                </p>
                {hasDiscount ? (
                  <>
                    <span className="pb-0.5 text-sm font-bold text-[var(--text-muted)] line-through sm:text-base">{formatPrice(currentOriginalPrice)}</span>
                    <span className="inline-flex items-center justify-center rounded-full border border-white/15 bg-gradient-to-r from-[#d80022] via-[#f12828] to-[#ff5a1f] px-3 py-1.5 text-[12px] font-black leading-none text-white shadow-[0_8px_20px_rgba(232,44,35,0.38)]">-{product.discountPercent}%</span>
                  </>
                ) : null}
              </div>
              {shortOverview ? (
                <p className="mt-4 max-w-xl whitespace-pre-line text-sm leading-6 text-[var(--text-muted)] sm:text-[15px]">
                  {shortOverview}
                </p>
              ) : null}

              {product.customerType !== "wholesale" && hasVariants ? (
                <div className="mt-7 border-y border-[var(--border)] py-5">
                  <p className="mb-2.5 text-xs font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">Varijanta</p>
                  <Select
                    value={selectedVariantId === null ? "base" : String(selectedVariantId)}
                    onChange={(event) => selectVariant(event.target.value)}
                    aria-label="Izaberi varijantu proizvoda"
                  >
                    <option value="base">{baseLabel}{product.baseStock <= 0 ? " — Nije na stanju" : ""}</option>
                    {product.variants.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        {variantLabel(variant)}{variant.stock <= 0 ? " — Nije na stanju" : ""}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}

              {product.customerType === "wholesale" ? <WholesalePackBuilder key={product.id} product={product} /> : <div className="mt-7 grid gap-3 pt-2 sm:grid-cols-[112px_minmax(0,1fr)] sm:items-end sm:pr-10 lg:mt-auto">
                <div>
                  <p className="mb-2 text-[11px] font-black uppercase tracking-[0.16em] text-[var(--text-muted)]">Količina</p>
                  <div className="grid h-12 grid-cols-[32px_1fr_32px] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                  <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="grid place-items-center text-[var(--text)] hover:bg-[var(--surface)]" aria-label="Smanji količinu"><Minus size={14} /></button>
                  <span className="grid place-items-center border-x border-[var(--border)] text-sm font-black text-[var(--text)]">{quantity}</span>
                  <button type="button" onClick={() => setQuantity((value) => Math.min(currentStock, value + 1))} disabled={!isAvailable || quantity >= currentStock} className="grid place-items-center text-[var(--text)] hover:bg-[var(--surface)] disabled:opacity-35" aria-label="Povećaj količinu"><Plus size={14} /></button>
                  </div>
                </div>
                <button type="button" disabled={!isAvailable} onClick={() => addItem(product.id, selectedVariant?.id ?? null, quantity)} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-black text-[var(--bg)] transition hover:bg-brand-600 disabled:opacity-45"><ShoppingCart size={18} /> Dodaj u korpu</button>
              </div>}
            </div>
        </section>
      </Container>

      {detailedDescription ? (
        <Container className="pb-10 pt-10 sm:pb-12 lg:pb-14">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,620px)_minmax(380px,1fr)] lg:gap-8 xl:gap-10">
            <section aria-labelledby="product-description-heading" className={`relative overflow-visible border border-[var(--border)] bg-transparent ${descriptionPromoImage ? "lg:col-span-2" : "lg:col-start-1"}`}>
              <div className="absolute -top-10 left-[-1px] z-10 flex h-10 min-w-[112px] items-center justify-center rounded-t-[3px] border border-b-0 border-brand-500 bg-[var(--bg)] px-6 after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-brand-500">
                <h2 id="product-description-heading" className="m-0 inline-flex h-full w-full items-center justify-center text-[13px] font-bold leading-none text-brand-500" style={{ fontFamily: "inherit" }}>Opis</h2>
              </div>

              {descriptionPromoImage ? (
                <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                  <div className="px-5 py-6 sm:px-7 sm:py-7 lg:px-8 lg:py-8">
                    <p className="whitespace-pre-line text-sm leading-7 text-[var(--text-muted)] sm:text-[15px]">{detailedDescription}</p>
                  </div>
                  <div className="flex items-center overflow-hidden border-t border-[var(--border)] lg:border-l lg:border-t-0">
                    <img
                      src={descriptionPromoImage}
                      alt={`${currentName} — Angling Master`}
                      className="block h-auto w-full object-contain object-center"
                    />
                  </div>
                </div>
              ) : (
                <div className="px-5 py-6 sm:px-7 sm:py-7">
                  <p className="whitespace-pre-line text-sm leading-7 text-[var(--text-muted)] sm:text-[15px]">{detailedDescription}</p>
                </div>
              )}
            </section>
          </div>
        </Container>
      ) : null}

      {recentlyViewed.length > 0 ? (
        <section className="border-t border-[var(--border)] bg-[var(--surface-2)]/45 py-9 sm:py-11">
          <Container>
            <div className="w-full lg:w-fit lg:max-w-full">
              <div className="mb-5">
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-brand-500">Nedavno pregledano</p>
                <h2 className="font-brand mt-1 text-2xl leading-none text-[var(--text)] sm:text-3xl">Poslednje gledani proizvodi</h2>
              </div>

              <div className="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:w-max lg:max-w-full lg:gap-3 lg:overflow-visible">
                {recentlyViewed.map((item) => (
                  <div key={item.id} className="w-[188px] flex-none snap-start sm:w-[196px] lg:w-[202px]">
                    <ProductCard
                      id={item.id}
                      name={item.name}
                      sku={item.sku}
                      price={item.price}
                      originalPrice={item.originalPrice}
                      discountPercent={item.discountPercent}
                      href={item.href}
                      images={item.images}
                      coverLight={item.coverLight}
                      coverDark={item.coverDark}
                      available={item.available}
                      stock={item.stock}
                      variants={item.variants}
                      compact
                    />
                  </div>
                ))}
              </div>
            </div>
          </Container>
        </section>
      ) : null}

      {relatedProducts.length > 0 ? (
        <section className="border-y border-[var(--border)] bg-[var(--surface-2)]/45 py-9 sm:py-11">
          <Container>
            <div className="w-full lg:w-fit lg:max-w-full">
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.24em] text-brand-500">Još iz iste podkategorije</p>
                  <h2 className="font-brand mt-1 text-2xl leading-none text-[var(--text)] sm:text-3xl">Slični proizvodi</h2>
                </div>
                <Link to={relatedCategory ? categoryHref(relatedCategory) : "/proizvodi"} className="hidden shrink-0 items-center gap-2 text-xs font-bold text-brand-500 transition hover:text-brand-600 sm:inline-flex">
                  Pogledaj sve proizvode <span aria-hidden="true">→</span>
                </Link>
              </div>

              <div className="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:w-max lg:max-w-full lg:gap-3 lg:overflow-visible">
                {relatedProducts.map((item) => (
                  <div key={item.id} className="w-[188px] flex-none snap-start sm:w-[196px] lg:w-[202px]">
                    <ProductCard
                      id={item.id}
                      name={item.name}
                      sku={item.sku}
                      price={item.price}
                      originalPrice={item.originalPrice}
                      discountPercent={item.discountPercent}
                      href={item.href}
                      images={item.images}
                      coverLight={item.coverLight}
                      coverDark={item.coverDark}
                      available={item.available}
                      stock={item.stock}
                      variants={item.variants}
                      compact
                    />
                  </div>
                ))}
              </div>

              <Link to={relatedCategory ? categoryHref(relatedCategory) : "/proizvodi"} className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-brand-500 transition hover:text-brand-600 sm:hidden">
                Pogledaj sve proizvode <span aria-hidden="true">→</span>
              </Link>
            </div>
          </Container>
        </section>
      ) : null}

    </div>
  );
}


function ProductNotFound({ message }: { message: string }) { return <Container className="py-14 sm:py-20"><div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center"><h1 className="font-brand text-4xl text-[var(--text)]">Proizvod nije pronađen</h1><p className="mx-auto mt-3 max-w-lg text-sm text-[var(--text-muted)]">{message}</p><Link to="/proizvodi" className="mt-7 inline-flex h-11 items-center rounded-lg bg-brand-500 px-5 text-sm font-bold text-white">Nazad na proizvode</Link></div></Container>; }

import type { WholesaleRule } from "@/features/wholesale/wholesale.types";

export type ApiProductVariant = {
  id: number;
  productId: number;
  sku: string;
  aroma: string | null;
  size: string | null;
  packageLabel: string | null;
  price: string;
  stock: number;
  isActive: boolean;
  sortOrder: number;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ApiProduct = {
  customerType?: "retail" | "wholesale";
  wholesale?: WholesaleRule | null;
  id: number;
  sku: string;
  name: string;
  price: string;
  discountPercent: number;
  description: string | null;
  shortDescription: string | null;
  image: string | null;
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories?: string[];
  subcategories?: Array<{ category: string; name: string }>;
  variants?: ApiProductVariant[];
  fiscalTaxLabel: string | null;
  isFeatured: boolean;
  featuredSortOrder: number;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ProductImage = {
  id: number;
  productId: number;
  imageUrl: string;
  altText: string;
  sortOrder: number;
  displayTheme?: "light" | "dark" | "shared" | "featured";
  contentType?: string | null;
  sizeBytes?: number | null;
};

export type ShopProductVariant = {
  id: number;
  productId: number;
  sku: string;
  aroma: string | null;
  size: string | null;
  packageLabel: string | null;
  price: number;
  originalPrice: number;
  stock: number;
  available: boolean;
  sortOrder: number;
};

export type ShopProduct = {
  baseStock: number;
  basePrice: number;
  customerType?: "retail" | "wholesale";
  wholesale?: WholesaleRule | null;
  id: number;
  sku: string;
  name: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  description: string | null;
  shortDescription: string | null;
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories: string[];
  subcategories: Array<{ category: string; name: string }>;
  variants: ShopProductVariant[];
  fiscalTaxLabel: string | null;
  isFeatured: boolean;
  featuredSortOrder: number;
  featuredImage: string | null;
  available: boolean;
  image: string | null;
  images: string[];
  galleryLight: string[];
  galleryDark: string[];
  coverLight: string | null;
  coverDark: string | null;
  href: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export function toShopProduct(product: ApiProduct, images: ProductImage[] = []): ShopProduct {
  const sortedImageRecords = [...images].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const imageTheme = (image: ProductImage) => image.displayTheme ?? "shared";

  // The admin-only homepage artwork must never leak into the regular catalog,
  // product gallery, cart thumbnails or LIGHT/DARK cover selection.
  const featuredImages = sortedImageRecords.filter((image) => imageTheme(image) === "featured");
  const storefrontImageRecords = sortedImageRecords.filter((image) => imageTheme(image) !== "featured");
  const sortedImages = storefrontImageRecords.map((image) => image.imageUrl).filter(Boolean);
  const fallbackImages = product.image ? [product.image] : [];
  const uniqueImages = Array.from(new Set([...sortedImages, ...fallbackImages]));
  const lightImages = storefrontImageRecords.filter((image) => imageTheme(image) === "light");
  const darkImages = storefrontImageRecords.filter((image) => imageTheme(image) === "dark");
  const sharedImages = storefrontImageRecords.filter((image) => imageTheme(image) === "shared");
  const featuredImage = featuredImages[0]?.imageUrl ?? null;

  const coverLight = lightImages.find((image) => image.sortOrder === 0)?.imageUrl
    ?? lightImages[0]?.imageUrl
    ?? sharedImages.find((image) => image.sortOrder === 0)?.imageUrl
    ?? sharedImages[0]?.imageUrl
    ?? product.image
    ?? uniqueImages[0]
    ?? null;

  const coverDark = darkImages.find((image) => image.sortOrder === 1)?.imageUrl
    ?? darkImages[0]?.imageUrl
    ?? sharedImages.find((image) => image.sortOrder === 1)?.imageUrl
    ?? sharedImages[0]?.imageUrl
    ?? coverLight;
  const sharedGallery = sortedImageRecords
    .filter((image) => imageTheme(image) === "shared")
    .map((image) => image.imageUrl)
    .filter(Boolean);
  const lightGallery = sortedImageRecords
    .filter((image) => imageTheme(image) === "light" && image.imageUrl !== coverLight)
    .map((image) => image.imageUrl)
    .filter(Boolean);
  const darkGallery = sortedImageRecords
    .filter((image) => imageTheme(image) === "dark" && image.imageUrl !== coverDark)
    .map((image) => image.imageUrl)
    .filter(Boolean);
  const galleryLight = Array.from(new Set([...lightGallery, ...sharedGallery]));
  const galleryDark = Array.from(new Set([...darkGallery, ...sharedGallery]));
  const discountPercent = Math.max(0, Math.min(100, Number(product.discountPercent ?? 0)));
  const discountedPrice = (value: number) => discountPercent > 0
    ? Math.round(value * (100 - discountPercent)) / 100
    : value;
  const variants = (product.variants ?? [])
    .filter((variant) => variant.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .map((variant) => ({
      id: variant.id,
      productId: variant.productId,
      sku: variant.sku,
      aroma: variant.aroma,
      size: variant.size,
      packageLabel: variant.packageLabel,
      price: discountedPrice(Number(variant.price)),
      originalPrice: Number(variant.price),
      stock: variant.stock,
      available: variant.stock > 0,
      sortOrder: variant.sortOrder,
    }));
  const baseRegularPrice = Number(product.price);
  const variantRegularPrices = (product.variants ?? []).filter((variant) => variant.isActive).map((variant) => Number(variant.price));
  const displayOriginalPrice = Math.min(baseRegularPrice, ...variantRegularPrices);
  const variantPrices = variants.map((variant) => variant.price);
  const wholesaleOptions = product.wholesale?.allowedVariantIds;
  const allowedPrices = wholesaleOptions ? [
    ...(wholesaleOptions.includes(null) ? [Number(product.price)] : []),
    ...variants.filter(v => wholesaleOptions.includes(v.id)).map(v => v.price),
  ] : [];
  const displayPrice = allowedPrices.length ? Math.min(...allowedPrices) : Math.min(discountedPrice(baseRegularPrice), ...variantPrices);
  const displayStock = product.stock + variants.reduce((sum, variant) => sum + variant.stock, 0);
  const categories = Array.from(new Set([...(product.categories ?? []), product.category].map((value) => value?.trim()).filter(Boolean))) as string[];

  return {
    baseStock: product.stock,
    basePrice: discountedPrice(Number(product.price)),
    customerType: product.customerType,
    wholesale: product.wholesale,
    id: product.id,
    sku: product.sku,
    name: product.name,
    price: displayPrice,
    originalPrice: displayOriginalPrice,
    discountPercent,
    description: product.description,
    shortDescription: product.shortDescription,
    stock: displayStock,
    shippingWeightGrams: product.shippingWeightGrams,
    category: categories[0] ?? product.category,
    categories,
    subcategories: product.subcategories ?? [],
    variants,
    fiscalTaxLabel: product.fiscalTaxLabel,
    isFeatured: Boolean(product.isFeatured),
    featuredSortOrder: Number(product.featuredSortOrder ?? 0),
    featuredImage,
    available: product.isActive && displayStock > 0,
    image: product.image,
    images: uniqueImages,
    galleryLight,
    galleryDark,
    coverLight,
    coverDark,
    href: `/proizvodi/${product.id}`,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function extractSizeFromProductName(name: string) {
  return name.match(/\b\d+(?:[.,]\d+)?\s*mm\b/i)?.[0]?.replace(/\s+/g, "") ?? null;
}

export function productNameForVariant(name: string, variant: Pick<ShopProductVariant, "size"> | null) {
  const baseSize = extractSizeFromProductName(name);
  if (!variant?.size || !baseSize) return name;
  const escaped = baseSize.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*");
  return name.replace(new RegExp(escaped, "i"), () => variant.size!);
}

export function variantLabel(variant: ShopProductVariant) {
  return [variant.aroma, variant.size, variant.packageLabel].filter(Boolean).join(" · ") || variant.sku;
}

export function normalizeCategory(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

export function categoryHref(category: string) {
  return `/proizvodi?category=${encodeURIComponent(category)}`;
}

export function subcategoryKey(item: { category: string; name: string }) {
  return JSON.stringify([normalizeCategory(item.category), normalizeCategory(item.name)]);
}

export function subcategoryHref(item: { category: string; name: string }) {
  return `${categoryHref(item.category)}&subcategory=${encodeURIComponent(item.name)}`;
}

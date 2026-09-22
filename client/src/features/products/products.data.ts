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
  id: number;
  sku: string;
  name: string;
  price: string;
  description: string | null;
  image: string | null;
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories?: string[];
  variants?: ApiProductVariant[];
  fiscalTaxLabel: string | null;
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
  stock: number;
  available: boolean;
  sortOrder: number;
};

export type ShopProduct = {
  id: number;
  sku: string;
  name: string;
  price: number;
  description: string | null;
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories: string[];
  variants: ShopProductVariant[];
  fiscalTaxLabel: string | null;
  available: boolean;
  image: string | null;
  images: string[];
  coverLight: string | null;
  coverDark: string | null;
  href: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export function toShopProduct(product: ApiProduct, images: ProductImage[] = []): ShopProduct {
  const sortedImageRecords = [...images].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const sortedImages = sortedImageRecords.map((image) => image.imageUrl).filter(Boolean);
  const fallbackImages = product.image ? [product.image] : [];
  const uniqueImages = Array.from(new Set([...sortedImages, ...fallbackImages]));
  const coverLight = sortedImageRecords.find((image) => image.sortOrder === 0)?.imageUrl ?? product.image ?? uniqueImages[0] ?? null;
  const coverDark = sortedImageRecords.find((image) => image.sortOrder === 1)?.imageUrl ?? coverLight;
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
      price: Number(variant.price),
      stock: variant.stock,
      available: variant.stock > 0,
      sortOrder: variant.sortOrder,
    }));
  const basePrice = Number(product.price);
  const variantPrices = variants.map((variant) => variant.price);
  const displayPrice = Math.min(basePrice, ...variantPrices);
  const displayStock = product.stock + variants.reduce((sum, variant) => sum + variant.stock, 0);
  const categories = Array.from(new Set([...(product.categories ?? []), product.category].map((value) => value?.trim()).filter(Boolean))) as string[];

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    price: displayPrice,
    description: product.description,
    stock: displayStock,
    shippingWeightGrams: product.shippingWeightGrams,
    category: categories[0] ?? product.category,
    categories,
    variants,
    fiscalTaxLabel: product.fiscalTaxLabel,
    available: product.isActive && displayStock > 0,
    image: product.image,
    images: uniqueImages,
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
  return name.replace(new RegExp(escaped, "i"), variant.size);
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

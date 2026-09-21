export type ApiProduct = {
  id: number;
  sku: string;
  name: string;
  price: string;
  description: string | null;
  image: string | null;
  stock: number;
  category: string;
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

export type ShopProduct = {
  id: number;
  sku: string;
  name: string;
  price: number;
  description: string | null;
  stock: number;
  category: string;
  fiscalTaxLabel: string | null;
  available: boolean;
  image: string | null;
  images: string[];
  href: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export function toShopProduct(product: ApiProduct, images: ProductImage[] = []): ShopProduct {
  const sortedImages = [...images]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .map((image) => image.imageUrl)
    .filter(Boolean);

  const fallbackImages = product.image ? [product.image] : [];
  const uniqueImages = Array.from(new Set([...sortedImages, ...fallbackImages]));

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    price: Number(product.price),
    description: product.description,
    stock: product.stock,
    category: product.category,
    fiscalTaxLabel: product.fiscalTaxLabel,
    available: product.isActive && product.stock > 0,
    image: product.image,
    images: uniqueImages,
    href: `/proizvodi/${product.id}`,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function normalizeCategory(value: string) {
  return value.trim().toLowerCase();
}

export function categoryHref(category: string) {
  return `/proizvodi?category=${encodeURIComponent(category)}`;
}

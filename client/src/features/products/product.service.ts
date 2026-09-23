import axios from "axios";
import { api } from "@/services/api";
import {
  type ApiProduct,
  type ProductImage,
  type ShopProduct,
  toShopProduct,
} from "./products.data";

export type ProductListResponse = {
  products: ApiProduct[];
  page: number;
  pageSize: number;
};

const productImageCache = new Map<number, ProductImage[]>();
const productImageRequests = new Map<number, Promise<ProductImage[]>>();

export function invalidateProductImagesCache(productId?: number) {
  if (typeof productId === "number") {
    productImageCache.delete(productId);
    productImageRequests.delete(productId);
    return;
  }
  productImageCache.clear();
  productImageRequests.clear();
}

async function hydrateProducts(products: ApiProduct[]) {
  return Promise.all(
    products.map(async (product) => {
      const images = await getProductImages(product.id).catch(() => [] as ProductImage[]);
      return toShopProduct(product, images);
    }),
  );
}

export async function listProducts(page = 1, pageSize = 100) {
  const { data } = await api.get<ProductListResponse>("/products", {
    params: { page, pageSize },
  });
  return hydrateProducts(data.products);
}

export async function listAllProducts(pageSize = 100, maxPages = 20) {
  const all: ShopProduct[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const batch = await listProducts(page, pageSize);
    all.push(...batch);
    if (batch.length < pageSize) break;
  }
  return all;
}

export async function searchProducts(query: string) {
  const { data } = await api.get<{ products: ApiProduct[] }>("/products/search", {
    params: { q: query },
  });
  return hydrateProducts(data.products);
}

export async function listProductsByCategory(category: string) {
  const { data } = await api.get<{ products: ApiProduct[] }>(
    `/products/category/${encodeURIComponent(category)}`,
  );
  return hydrateProducts(data.products);
}

export async function getProductImages(productId: number) {
  const cached = productImageCache.get(productId);
  if (cached) return cached;

  const pending = productImageRequests.get(productId);
  if (pending) return pending;

  const request = api
    .get<{ images: ProductImage[] }>(`/products/${productId}/images`)
    .then(({ data }) => {
      const images = data.images ?? [];
      productImageCache.set(productId, images);
      return images;
    })
    .finally(() => {
      productImageRequests.delete(productId);
    });

  productImageRequests.set(productId, request);
  return request;
}

async function getProductImagesForDetails(productId: number): Promise<ProductImage[]> {
  try {
    return await getProductImages(productId);
  } catch {
    // A catalog page can create many image metadata requests at once. If one
    // transiently fails, retry once instead of immediately showing the legacy
    // product.image fallback (which may be the LIGHT/white-background asset).
    productImageRequests.delete(productId);
    await new Promise((resolve) => setTimeout(resolve, 180));

    try {
      return await getProductImages(productId);
    } catch {
      return [];
    }
  }
}

export async function getProduct(productId: number) {
  const [{ data }, images] = await Promise.all([
    api.get<{ product: ApiProduct }>(`/products/${productId}`),
    getProductImagesForDetails(productId),
  ]);
  return toShopProduct(data.product, images);
}

export async function getProductsByIds(ids: number[]) {
  const unique = Array.from(new Set(ids.filter((id) => Number.isInteger(id) && id > 0)));
  const results = await Promise.all(
    unique.map(async (id) => {
      try {
        return await getProduct(id);
      } catch {
        return null;
      }
    }),
  );
  return results.filter((product): product is ShopProduct => Boolean(product));
}

export function productErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;
    if (error.response?.status === 404) return "Proizvod nije pronađen.";
    if (!error.response) return "Nije moguće povezati se sa prodavnicom. Proveri da li je backend pokrenut.";
  }
  return "Došlo je do greške pri učitavanju proizvoda.";
}

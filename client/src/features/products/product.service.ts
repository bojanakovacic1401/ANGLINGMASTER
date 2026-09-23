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

async function getProductImagesBatch(productIds: number[]) {
  const uniqueIds = Array.from(new Set(productIds.filter((id) => Number.isInteger(id) && id > 0)));
  const missingIds = uniqueIds.filter((id) => !productImageCache.has(id));

  if (missingIds.length > 0) {
    const { data } = await api.get<{ imagesByProduct: Record<string, ProductImage[]> }>(
      "/products/images/batch",
      { params: { ids: missingIds.join(",") } },
    );

    for (const id of missingIds) {
      productImageCache.set(id, data.imagesByProduct?.[String(id)] ?? []);
    }
  }

  const result = new Map<number, ProductImage[]>();
  for (const id of uniqueIds) {
    result.set(id, productImageCache.get(id) ?? []);
  }
  return result;
}

async function hydrateProducts(products: ApiProduct[]) {
  if (products.length === 0) return [];

  try {
    const imagesByProduct = await getProductImagesBatch(products.map((product) => product.id));
    return products.map((product) => toShopProduct(product, imagesByProduct.get(product.id) ?? []));
  } catch {
    // The product list itself is still useful if image metadata is temporarily unavailable.
    // Crucially, do not fall back to one HTTP request per product.
    return products.map((product) => toShopProduct(product, productImageCache.get(product.id) ?? []));
  }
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
  const delays = [0, 160, 420];

  for (let attempt = 0; attempt < delays.length; attempt += 1) {
    if (delays[attempt] > 0) {
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }

    try {
      return await getProductImages(productId);
    } catch {
      productImageRequests.delete(productId);
      if (attempt === delays.length - 1) return [];
    }
  }

  return [];
}

async function getProductRecordForDetails(productId: number): Promise<ApiProduct> {
  const delays = [0, 180, 520];
  let lastError: unknown;

  for (let attempt = 0; attempt < delays.length; attempt += 1) {
    if (delays[attempt] > 0) {
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }

    try {
      const { data } = await api.get<{ product: ApiProduct }>(`/products/${productId}`);
      return data.product;
    } catch (error) {
      lastError = error;
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const transient = !error.response || status === 429 || status === 502 || status === 503 || status === 504;
        if (!transient) throw error;
      }
    }
  }

  throw lastError;
}

export async function getProduct(productId: number) {
  const [product, images] = await Promise.all([
    getProductRecordForDetails(productId),
    getProductImagesForDetails(productId),
  ]);
  return toShopProduct(product, images);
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

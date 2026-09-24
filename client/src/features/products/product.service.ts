import axios, { type AxiosRequestConfig } from "axios";
import { api } from "@/services/api";
import { type ApiProduct, type ProductImage, type ShopProduct, toShopProduct } from "./products.data";
export type ProductListResponse = { products: ApiProduct[]; page: number; pageSize: number };
const imagesCache = new Map<number, { images: ProductImage[]; expires: number }>();
let cacheGeneration = 0;
let activeReads = 0;
const waiters: Array<() => void> = [];
let retryNotBefore = 0;
const COOLDOWN_KEY = "angling-master-products-retry-after";
const canceled = () => new axios.CanceledError("Request cancelled");
async function limitedRead<T>(signal: AbortSignal | undefined, work: () => Promise<T>): Promise<T> {
  if (signal?.aborted) throw canceled();
  if (activeReads >= 4) await new Promise<void>((resolve, reject) => {
    const resume = () => { signal?.removeEventListener("abort", abort); activeReads += 1; resolve(); };
    const abort = () => { const i = waiters.indexOf(resume); if (i !== -1) waiters.splice(i, 1); reject(canceled()); };
    waiters.push(resume); signal?.addEventListener("abort", abort, { once: true });
  }); else activeReads += 1;
  try { if (signal?.aborted) throw canceled(); return await work(); }
  finally { activeReads -= 1; waiters.shift()?.(); }
}
function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(canceled()); return; }
    const abort = () => { clearTimeout(timer); reject(canceled()); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });
}
async function read<T>(url: string, config: AxiosRequestConfig = {}): Promise<T> {
  const signal = config.signal as AbortSignal | undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      return await limitedRead(signal, async () => {
        try { retryNotBefore = Math.max(retryNotBefore, Number(localStorage.getItem(COOLDOWN_KEY)) || 0); } catch { /* Memory cooldown remains available. */ }
        if (Date.now() < retryNotBefore) throw new Error(`Prodavnica je privremeno opterećena. Pokušaj ponovo za ${Math.ceil((retryNotBefore - Date.now()) / 1000)} s.`);
        return (await api.get<T>(url, config)).data;
      });
    } catch (error) {
      if (signal?.aborted || axios.isCancel(error)) throw error;
      if (!axios.isAxiosError(error)) throw error;
      const status = error.response?.status;
      if (status === 429) {
        const raw = String(error.response?.headers?.["retry-after"] ?? "60");
        const seconds = Number(raw);
        const until = raw.trim() && Number.isFinite(seconds) ? Date.now() + Math.max(1, seconds) * 1000 : Date.parse(raw);
        retryNotBefore = Math.max(retryNotBefore, Number.isFinite(until) ? until : Date.now() + 60_000);
        try { localStorage.setItem(COOLDOWN_KEY, String(retryNotBefore)); } catch { /* Respect cooldown within this tab. */ }
        throw error; // No retry storm while the server has explicitly asked us to wait.
      }
      const transient = !error.response || status === 502 || status === 503 || status === 504;
      if (!transient || attempt >= 2) throw error;
      await sleep(300 * 3 ** attempt + Math.floor(Math.random() * 150), signal);
    }
  }
}
function cachedImages(id: number) {
  const cached = imagesCache.get(id);
  if (cached && cached.expires > Date.now()) return cached.images;
  imagesCache.delete(id); return undefined;
}
function cacheImages(id: number, images: ProductImage[], generation: number) {
  if (generation !== cacheGeneration) return;
  imagesCache.set(id, { images, expires: Date.now() + 300_000 });
  while (imagesCache.size > 500) imagesCache.delete(imagesCache.keys().next().value!);
}
export function invalidateProductImagesCache(id?: number) {
  cacheGeneration += 1;
  if (id !== undefined) imagesCache.delete(id); else imagesCache.clear();
}
async function hydrateProducts(products: ApiProduct[], signal?: AbortSignal) {
  const generation = cacheGeneration;
  const missing = [...new Set(products.map(p => p.id))].filter(id => !cachedImages(id));
  try {
    for (let offset = 0; offset < missing.length; offset += 100) {
      const ids = missing.slice(offset, offset + 100);
      const data = await read<{ imagesByProduct: Record<string, ProductImage[]> }>("/products/images/batch", { params: { ids: ids.join(",") }, signal });
      for (const id of ids) if (Array.isArray(data.imagesByProduct?.[String(id)])) cacheImages(id, data.imagesByProduct[String(id)], generation);
    }
  } catch (error) { if (signal?.aborted) throw error; /* Keep catalog usable when image metadata fails. */ }
  return products.map(product => toShopProduct(product, cachedImages(product.id) ?? []));
}
export async function listProducts(page = 1, pageSize = 100, signal?: AbortSignal) {
  const data = await read<ProductListResponse>("/products", { params: { page, pageSize }, signal });
  return hydrateProducts(data.products, signal);
}
export async function listAllProducts(pageSize = 100, maxPages = 20, signal?: AbortSignal) {
  const result: ShopProduct[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const batch = await listProducts(page, pageSize, signal); result.push(...batch);
    if (batch.length < pageSize) break;
  }
  return result;
}
export async function searchProducts(query: string, signal?: AbortSignal) {
  const data = await read<{ products: ApiProduct[] }>("/products/search", { params: { q: query }, signal });
  return hydrateProducts(data.products, signal);
}
export async function listProductsByCategory(category: string, signal?: AbortSignal) {
  const data = await read<{ products: ApiProduct[] }>(`/products/category/${encodeURIComponent(category)}`, { signal });
  return hydrateProducts(data.products, signal);
}
export async function getProductImages(id: number, signal?: AbortSignal) {
  const cached = cachedImages(id); if (cached) return cached;
  const generation = cacheGeneration;
  const data = await read<{ images: ProductImage[] }>(`/products/${id}/images`, { signal });
  const images = data.images ?? []; cacheImages(id, images, generation); return images;
}
export async function getProduct(id: number, signal?: AbortSignal) {
  const [data, images] = await Promise.all([
    read<{ product: ApiProduct }>(`/products/${id}`, { signal }),
    getProductImages(id, signal).catch(error => { if (signal?.aborted) throw error; return []; }),
  ]);
  return toShopProduct(data.product, images);
}
export async function getProductsByIds(ids: number[], signal?: AbortSignal) {
  const unique = [...new Set(ids.filter(id => Number.isSafeInteger(id) && id > 0))];
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort(); else signal?.addEventListener("abort", abort, { once: true });
  try {
    const results = await Promise.all(unique.map(async id => {
      try { return await getProduct(id, controller.signal); }
      catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return null;
        controller.abort(); throw error;
      }
    }));
    return results.filter((p): p is ShopProduct => p !== null);
  } finally { signal?.removeEventListener("abort", abort); }
}
export function productErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 429) return "Prodavnica je privremeno opterećena. Sačekaj malo i pokušaj ponovo.";
    if (error.response?.status === 404) return "Proizvod nije pronađen.";
    if (!error.response) return "Nije moguće povezati se sa prodavnicom. Proveri vezu i pokušaj ponovo.";
    const message = error.response.data?.message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return error instanceof Error ? error.message : "Došlo je do greške pri učitavanju proizvoda.";
}

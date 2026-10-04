import { Boxes, ChevronLeft, ChevronRight, ImagePlus, PackagePlus, PackageX, Pencil, Plus, RefreshCw, Search, Star, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  adminErrorMessage,
  createProduct,
  createProductVariant,
  deactivateProductVariant,
  deleteProductImage,
  deleteProductPermanently,
  getAdminDashboard,
  getAdminProducts,
  getProductById,
  getProductImages,
  getProductSubcategories,
  setProductActive,
  updateProduct,
  updateProductVariant,
  uploadProductImage,
  type AdminDashboardMetrics,
  type AdminProduct,
  type AdminProductVariant,
  type ProductImageRecord,
  type ProductVariantUpdatePayload,
} from "@/features/admin/admin.service";
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminPanelHeader, AdminStatus, MetricCard } from "@/features/admin/components/AdminUi";
import { activeProductVariants } from "@/features/admin/productEditor.helpers";

const emptyForm = { sku: "", name: "", price: "", discountPercent: 0, shortDescription: "", description: "", stock: 0, shippingWeightGrams: 500, categories: [] as string[], subcategories: [] as Array<{ category: string; name: string }>, fiscalTaxLabel: "A", isFeatured: false, featuredSortOrder: 0 };
type VariantDraft = Omit<AdminProductVariant, "productId" | "isActive"> & { id: number; isNew?: boolean; originalStock?: number };
type ImageTheme = "light" | "dark" | "shared" | "featured";
type PendingImage = { id: string; file: File; previewUrl: string; sortOrder: number; displayTheme: ImageTheme };
const emptyVariant = (): VariantDraft => ({ id: -Date.now(), sku: "", aroma: null, size: null, packageLabel: null, price: "", stock: 0, sortOrder: 0, isNew: true });

export function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stockState, setStockState] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [metrics, setMetrics] = useState<AdminDashboardMetrics["products"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AdminProduct | null | "new">(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deletingProductId, setDeletingProductId] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getAdminProducts({
      page,
      pageSize,
      ...(search ? { search } : {}),
      ...(stockState !== "all" ? { stockState } : {}),
    }, controller.signal)
      .then((data) => {
        if (page > data.totalPages) {
          setPage(data.totalPages);
          return;
        }

        setProducts(data.products);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(adminErrorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [refreshKey, search, stockState, page, pageSize]);

  useEffect(() => {
    const controller = new AbortController();
    getAdminDashboard(controller.signal)
      .then((data) => setMetrics(data.products))
      .catch(() => undefined);

    return () => controller.abort();
  }, [refreshKey]);

  const categories = useMemo(() => Array.from(new Set(products.flatMap((item) => item.categories?.length ? item.categories : [item.category]).filter(Boolean))).sort(), [products]);
  const visibleStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const visibleEnd = Math.min(page * pageSize, total);

  return <>
    <AdminPageHeader
      eyebrow="CATALOG"
      title="Proizvodi"
      description="Centralno upravljanje katalogom, cenama, varijantama, slikama i stanjem zaliha."
      actions={<button type="button" onClick={() => setEditing("new")} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-xs font-black text-black transition hover:bg-brand-400"><PackagePlus size={16} /> Novi proizvod</button>}
    />

    <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard label="Ukupno proizvoda" value={metrics?.total ?? total} note={search || stockState !== "all" ? `${total} odgovara filteru` : "Ceo katalog"} icon={Boxes} />
      <MetricCard label="Aktivni" value={metrics?.active ?? "—"} note="Vidljivi u prodavnici" icon={Boxes} accent="positive" />
      <MetricCard label="Niska zaliha" value={metrics?.lowStock ?? "—"} note="5 ili manje komada" icon={PackageX} accent={metrics && metrics.lowStock > 0 ? "warning" : "neutral"} />
      <MetricCard label="Bez zalihe" value={metrics?.outOfStock ?? "—"} note="Traži dopunu lagera" icon={PackageX} accent={metrics && metrics.outOfStock > 0 ? "warning" : "neutral"} />
    </div>

    <AdminPanel className="mb-5 overflow-hidden">
      <AdminPanelHeader title="Filter kataloga" description="Pretraži naziv ili SKU i suzi prikaz prema stanju zalihe." />
      <div className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_220px_130px_auto]">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 transition focus-within:border-brand-500/50"><Search size={15} className="text-[var(--admin-muted)]" /><input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Pretraži naziv ili SKU..." className="min-w-0 flex-1 bg-transparent text-sm text-[var(--admin-text)] outline-none placeholder:text-[var(--admin-faint)]" /></label>
        <select value={stockState} onChange={(e) => { setStockState(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs font-bold text-[var(--admin-text)] outline-none focus:border-brand-500/50"><option value="all">Sve zalihe</option><option value="in_stock">Na stanju</option><option value="low_stock">Niska zaliha</option><option value="out_of_stock">Bez zalihe</option></select>
        <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="h-10 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs font-bold text-[var(--admin-text)] outline-none focus:border-brand-500/50" aria-label="Broj proizvoda po strani"><option value={25}>25 / str.</option><option value={50}>50 / str.</option><option value={100}>100 / str.</option></select>
        <button type="button" onClick={() => setRefreshKey((v) => v + 1)} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 text-xs font-black text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-400"><RefreshCw size={14} /> Osveži</button>
      </div>
    </AdminPanel>

    {error ? <AdminError message={error} /> : null}
    {loading ? <AdminLoading /> : null}
    {!loading && !error ? (
      <AdminPanel className="overflow-hidden">
        <AdminPanelHeader title={`Katalog · ${total}`} description={total > 0 ? `Prikaz ${visibleStart}–${visibleEnd} od ${total} proizvoda.` : "Aktivacija, izmene i trajno brisanje proizvoda."} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-subtle)] text-[9px] font-black uppercase tracking-[0.14em] text-[var(--admin-muted)]"><tr><th className="px-5 py-3.5">Proizvod</th><th className="px-4 py-3.5">Kategorija</th><th className="px-4 py-3.5">Cena</th><th className="px-4 py-3.5">Lager</th><th className="px-4 py-3.5">Početna</th><th className="px-4 py-3.5">Status</th><th className="px-5 py-3.5 text-right">Akcije</th></tr></thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {products.map((product) => (
                <tr key={product.id} className="transition hover:bg-[var(--admin-subtle)]">
                  <td className="px-5 py-3.5"><div className="flex items-center gap-3"><div className="grid h-11 w-11 flex-none place-items-center overflow-hidden rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[9px] font-black text-[var(--admin-muted)]">{product.image ? <img src={product.image} alt="" className="h-full w-full object-cover" /> : "AM"}</div><div className="min-w-0"><p className="max-w-[340px] truncate font-black text-[var(--admin-text)]">{product.name}</p><p className="mt-1 font-mono text-[10px] text-[var(--admin-muted)]">{product.sku}</p></div></div></td>
                  <td className="px-4 py-3.5 text-xs font-bold text-[var(--admin-muted)]">{product.category}</td>
                  <td className="px-4 py-3.5">{(product.discountPercent ?? 0) > 0 ? <div><span className="text-[10px] font-bold text-[var(--admin-faint)] line-through">{formatProductMoney(product.price)}</span><div className="font-black text-brand-400">{formatProductMoney(discountedAdminPrice(product.price, product.discountPercent ?? 0))} <span className="ml-1 text-[9px]">-{product.discountPercent}%</span></div></div> : <span className="font-black text-[var(--admin-text)]">{formatProductMoney(product.price)}</span>}</td>
                  <td className="px-4 py-3.5"><span className={`font-black ${product.stock <= 0 ? "text-rose-700 dark:text-rose-300" : product.stock <= 5 ? "text-amber-700 dark:text-amber-200" : "text-[var(--admin-text)]"}`}>{product.stock}</span></td>
                  <td className="px-4 py-3.5">{product.isFeatured ? <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-1 text-[10px] font-black text-brand-400"><Star size={12} fill="currentColor" /> #{product.featuredSortOrder}</span> : <span className="text-xs text-[var(--admin-faint)]">—</span>}</td><td className="px-4 py-3.5"><AdminStatus value={product.isActive} /></td>
                  <td className="px-5 py-3.5"><div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(product)} className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-400" title="Izmeni proizvod"><Pencil size={14} /></button><button type="button" onClick={async () => { try { await setProductActive(product.id, !product.isActive); setRefreshKey((v) => v + 1); } catch (e) { setError(adminErrorMessage(e)); } }} className="h-8 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-[10px] font-black uppercase tracking-[0.08em] text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-400">{product.isActive ? "Deaktiviraj" : "Aktiviraj"}</button><button type="button" disabled={deletingProductId === product.id} onClick={async () => { const confirmed = window.confirm(`Trajno obrisati proizvod "${product.name}"?\n\nOvo se ne može poništiti.`); if (!confirmed) return; try { setDeletingProductId(product.id); setError(""); await deleteProductPermanently(product.id); setRefreshKey((v) => v + 1); } catch (e) { setError(adminErrorMessage(e)); } finally { setDeletingProductId(null); } }} className="grid h-8 w-8 place-items-center rounded-lg border border-rose-400/20 bg-rose-400/[0.035] text-rose-300 transition hover:bg-rose-400/[0.1] disabled:cursor-wait disabled:opacity-45" title="Trajno obriši proizvod" aria-label={`Trajno obriši ${product.name}`}><Trash2 size={14} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {products.length === 0 ? <p className="p-10 text-center text-sm font-bold text-[var(--admin-muted)]">Nema proizvoda za izabrane filtere.</p> : null}
        {total > 0 ? (
          <div className="flex flex-col gap-3 border-t border-[var(--admin-border)] bg-[var(--admin-subtle)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-bold text-[var(--admin-muted)]">Prikazano {visibleStart}–{visibleEnd} od {total}</p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-black text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-400 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={15} /> Prethodna</button>
              <span className="min-w-[92px] text-center text-xs font-black text-[var(--admin-text)]">{page} / {totalPages}</span>
              <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-black text-[var(--admin-muted)] transition hover:border-brand-500/40 hover:text-brand-400 disabled:cursor-not-allowed disabled:opacity-40">Sledeća <ChevronRight size={15} /></button>
            </div>
          </div>
        ) : null}
      </AdminPanel>
    ) : null}

    {editing ? <ProductEditor product={editing === "new" ? null : editing} knownCategories={categories} onClose={() => setEditing(null)} onVariantRemoved={() => setRefreshKey(v => v + 1)} onSaved={() => { setEditing(null); setRefreshKey((v) => v + 1); }} /> : null}
  </>;
}

function discountedAdminPrice(value: string, discountPercent: number) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  const percent = Math.max(0, Math.min(100, Number(discountPercent || 0)));
  return (Math.round(amount * (100 - percent)) / 100).toFixed(2);
}

function formatProductMoney(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `${value} RSD`;
  return new Intl.NumberFormat("sr-RS", { style: "currency", currency: "RSD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

import { WholesaleRuleEditor } from "@/features/wholesale/WholesaleRuleEditor";

function ProductEditor({ product, knownCategories, onClose, onSaved, onVariantRemoved }: { product: AdminProduct | null; knownCategories: string[]; onClose: () => void; onSaved: () => void; onVariantRemoved: () => void }) {
  const [form, setForm] = useState(emptyForm);
  const [categoryInput, setCategoryInput] = useState("");
  const [subcategoryInput, setSubcategoryInput] = useState("");
  const [subcategoryParent, setSubcategoryParent] = useState("");
  const [knownSubcategories, setKnownSubcategories] = useState<Array<{ category: string; name: string }>>([]);
  const [removingVariantId, setRemovingVariantId] = useState<number | null>(null);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [images, setImages] = useState<ProductImageRecord[]>([]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [createdProductId, setCreatedProductId] = useState<number | null>(null);
  const [originalStock, setOriginalStock] = useState<number | null>(null);
  const [loading, setLoading] = useState(Boolean(product));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!product) { setForm(emptyForm); setVariants([]); setImages([]); setCreatedProductId(null); setOriginalStock(null); setLoading(false); return; }
    Promise.all([getProductById(product.id), getProductImages(product.id)])
      .then(([details, productImages]) => {
        setForm({ sku: details.sku, name: details.name, price: details.price, discountPercent: details.discountPercent ?? 0, shortDescription: details.shortDescription ?? "", description: details.description ?? "", stock: details.stock, shippingWeightGrams: details.shippingWeightGrams ?? 500, categories: details.categories?.length ? details.categories : [details.category], subcategories: details.subcategories ?? [], fiscalTaxLabel: details.fiscalTaxLabel ?? "A", isFeatured: details.isFeatured ?? false, featuredSortOrder: details.featuredSortOrder ?? 0 });
        setOriginalStock(details.stock);
        setVariants(activeProductVariants(details.variants ?? []).map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          aroma: variant.aroma,
          size: variant.size,
          packageLabel: variant.packageLabel,
          price: variant.price,
          stock: variant.stock,
          originalStock: variant.stock,
          sortOrder: variant.sortOrder,
          isNew: false,
        })));
        setImages(productImages);
      }).catch((e) => setError(adminErrorMessage(e))).finally(() => setLoading(false));
  }, [product]);

  useEffect(() => {
    let active = true;
    getProductSubcategories().then(values => { if (active) setKnownSubcategories(values); })
      .catch(e => { if (active) setError(adminErrorMessage(e)); });
    return () => { active = false; };
  }, []);

  const selectedParent = form.categories.includes(subcategoryParent) ? subcategoryParent : form.categories[0] ?? "";
  const addSubcategory = () => {
    const name = subcategoryInput.trim();
    if (!name || !selectedParent) return;
    if (name.length > 80 || form.subcategories.length >= 30) { setError("Naziv podkategorije može imati najviše 80 znakova, a proizvod najviše 30 podkategorija."); return; }
    setForm(current => ({ ...current, subcategories: current.subcategories.some(s => s.category === selectedParent && s.name.toLowerCase() === name.toLowerCase())
      ? current.subcategories : [...current.subcategories, { category: selectedParent, name }] }));
    setSubcategoryInput("");
  };

  async function removeVariant(variant: VariantDraft) {
    if (saving || removingVariantId !== null) return;
    setRemovingVariantId(variant.id); setError("");
    try {
      const targetProductId = product?.id ?? createdProductId;
      if (!variant.isNew) {
        if (!targetProductId) throw new Error("Proizvod nije sačuvan.");
        await deactivateProductVariant(targetProductId, variant.id);
      }
      setVariants(current => current.filter(item => item.id !== variant.id));
      if (!variant.isNew) onVariantRemoved();
    } catch (e) { setError(adminErrorMessage(e)); }
    finally { setRemovingVariantId(null); }
  }

  const addCategory = (raw = categoryInput) => {
    const value = raw.trim(); if (!value) return;
    setForm((current) => ({ ...current, categories: Array.from(new Set([...current.categories, value])) })); setCategoryInput("");
  };
  const onCategoryKey = (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addCategory(); } };
  const updateVariantLocal = (id: number, patch: Partial<VariantDraft>) => setVariants((current) => current.map((variant) => variant.id === id ? { ...variant, ...patch } : variant));

  async function submit(event: FormEvent) {
    event.preventDefault(); if (saving || removingVariantId !== null) return; setSaving(true); setError("");
    try {
      if (!form.categories.length) throw new Error("Dodaj bar jednu kategoriju.");

      let targetProductId = product?.id ?? createdProductId;
      if (!targetProductId) {
        const created = await createProduct({
          sku: form.sku,
          name: form.name,
          price: form.price,
          discountPercent: Number(form.discountPercent),
          shortDescription: form.shortDescription.trim() || null,
          description: form.description.trim() || null,
          stock: Number(form.stock),
          shippingWeightGrams: Number(form.shippingWeightGrams),
          category: form.categories[0],
          categories: form.categories,
          subcategories: form.subcategories,
          fiscalTaxLabel: form.fiscalTaxLabel,
          isFeatured: form.isFeatured,
          featuredSortOrder: Number(form.featuredSortOrder),
        });
        targetProductId = created.id;
        setCreatedProductId(created.id);
      } else {
        const nextStock = Number(form.stock);
        const productPayload: Parameters<typeof updateProduct>[1] = {
          sku: form.sku,
          name: form.name,
          price: form.price,
          discountPercent: Number(form.discountPercent),
          shortDescription: form.shortDescription.trim() || null,
          description: form.description.trim() || null,
          shippingWeightGrams: Number(form.shippingWeightGrams),
          category: form.categories[0],
          categories: form.categories,
          subcategories: form.subcategories,
          fiscalTaxLabel: form.fiscalTaxLabel,
          isFeatured: form.isFeatured,
          featuredSortOrder: Number(form.featuredSortOrder),
        };
        if (originalStock !== null && nextStock !== originalStock) {
          productPayload.stock = nextStock;
          productPayload.expectedStock = originalStock;
        }
        await updateProduct(targetProductId, productPayload);
        if (productPayload.stock !== undefined) setOriginalStock(nextStock);
      }

      for (const [index, variant] of variants.entries()) {
        if (variant.isNew) {
          if (!variant.sku.trim()) continue;
          const createdVariant = await createProductVariant(targetProductId, {
            sku: variant.sku,
            aroma: variant.aroma,
            size: variant.size,
            packageLabel: variant.packageLabel,
            price: variant.price || form.price,
            stock: Number(variant.stock),
            sortOrder: index,
          });
          updateVariantLocal(variant.id, { id: createdVariant.id, stock: createdVariant.stock, originalStock: createdVariant.stock, isNew: false });
          continue;
        }

        const payload: ProductVariantUpdatePayload = {
          sku: variant.sku,
          aroma: variant.aroma,
          size: variant.size,
          packageLabel: variant.packageLabel,
          price: variant.price || form.price,
          sortOrder: index,
        };
        const nextVariantStock = Number(variant.stock);
        if (variant.originalStock !== undefined && nextVariantStock !== variant.originalStock) {
          payload.stock = nextVariantStock;
          payload.expectedStock = variant.originalStock;
        }
        await updateProductVariant(targetProductId, variant.id, payload);
        if (payload.stock !== undefined) updateVariantLocal(variant.id, { originalStock: nextVariantStock });
      }

      if (pendingImages.length) {
        const queue = [...pendingImages];
        for (let index = 0; index < queue.length; index += 1) {
          const pending = queue[index];
          try {
            const image = await uploadProductImage(targetProductId, pending.file, form.name, pending.sortOrder, pending.displayTheme);
            setImages((current) => [...current, image]);
            URL.revokeObjectURL(pending.previewUrl);
            setPendingImages((current) => current.filter((item) => item.id !== pending.id));
          } catch (uploadError) {
            setPendingImages(queue.slice(index));
            throw uploadError;
          }
        }
      }

      onSaved();
    } catch (e) {
      setError(e instanceof Error && !('response' in e) ? e.message : adminErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleFiles(files?: FileList | null, forcedSortOrder?: 0 | 1, displayTheme: ImageTheme = "shared") {
    if (!files?.length) return;
    const selected = Array.from(files);
    const invalid = selected.find((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type));
    if (invalid) { setError("Dozvoljene su JPEG, PNG i WebP slike."); return; }

    const targetProductId = product?.id ?? createdProductId;
    const themedExisting = images.filter((image) => image.displayTheme === displayTheme || (image.displayTheme === undefined && displayTheme === "shared"));
    const themedPending = pendingImages.filter((image) => image.displayTheme === displayTheme);
    const maxExistingSort = Math.max(1, ...themedExisting.map((image) => image.sortOrder), ...themedPending.map((image) => image.sortOrder));
    const staged = selected.map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
      sortOrder: forcedSortOrder ?? maxExistingSort + 1 + index,
      displayTheme,
    }));

    if (!targetProductId) {
      setPendingImages((current) => {
        const next = forcedSortOrder === undefined
          ? [...current, ...staged]
          : [...current.filter((image) => !(image.sortOrder === forcedSortOrder && image.displayTheme === displayTheme)), staged[0]];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      setError("");
      return;
    }

    setUploading(true); setError("");
    try {
      if (forcedSortOrder !== undefined) {
        const existingCover = images.find((image) => image.sortOrder === forcedSortOrder && image.displayTheme === displayTheme);
        const image = await uploadProductImage(
          targetProductId,
          selected[0],
          form.name || product?.name || "",
          forcedSortOrder,
          displayTheme,
          existingCover?.id,
        );
        setImages((current) => [
          ...current.filter((item) => item.id !== existingCover?.id && !(item.sortOrder === forcedSortOrder && item.displayTheme === displayTheme)),
          image,
        ].sort((a, b) => a.sortOrder - b.sortOrder));
      } else {
        for (const item of staged) {
          const image = await uploadProductImage(targetProductId, item.file, form.name || product?.name || "", item.sortOrder, item.displayTheme);
          setImages((current) => [...current, image].sort((a, b) => a.sortOrder - b.sortOrder));
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    } catch (e) {
      setError(adminErrorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  function removePendingImage(id: string) {
    setPendingImages((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.id !== id);
    });
  }

  return <div className="fixed inset-0 z-[100]"><button type="button" className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-label="Zatvori editor" /><aside className="absolute inset-y-0 right-0 w-full max-w-[820px] overflow-y-auto border-l border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-2xl">
    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--admin-border)] bg-[var(--admin-surface)] px-5 py-4 backdrop-blur-xl sm:px-7"><div><p className="text-[10px] font-black uppercase tracking-[0.22em] text-brand-500">{product ? `PROIZVOD #${product.id}` : "NOVI PROIZVOD"}</p><h2 className="mt-1 text-xl font-black text-[var(--admin-text)]">{product ? "Izmeni proizvod" : "Dodaj proizvod"}</h2></div><button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--admin-border)] text-[var(--admin-muted)] hover:border-brand-500 hover:text-brand-500"><X size={18} /></button></div>
    {loading ? <AdminLoading /> : <form onSubmit={submit} className="space-y-6 p-5 sm:p-7">{error ? <AdminError message={error} /> : null}
      <div className="grid gap-4 sm:grid-cols-2"><AdminField label="Naziv proizvoda" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required className="sm:col-span-2" /><AdminField label="Osnovni SKU" value={form.sku} onChange={(value) => setForm({ ...form, sku: value })} required /><AdminField label="Redovna cena (RSD)" value={form.price} onChange={(value) => setForm({ ...form, price: value })} required placeholder="590.00" /><AdminField label="Popust (%)" type="number" value={String(form.discountPercent)} onChange={(value) => setForm({ ...form, discountPercent: Math.max(0, Math.min(100, Number(value || 0))) })} placeholder="0" /><div className="sm:col-span-2 rounded-xl border border-brand-500/20 bg-brand-500/[0.05] px-4 py-3 text-xs text-[var(--admin-muted)]"><span className="font-black text-[var(--admin-text)]">Cena koja se prikazuje kupcu:</span> {formatProductMoney(discountedAdminPrice(form.price, form.discountPercent))}{form.discountPercent > 0 ? <span className="ml-2 font-black text-brand-400">(-{form.discountPercent}%)</span> : null}<span className="mt-1 block text-[10px] text-[var(--admin-faint)]">Popust važi i za sve varijante proizvoda. 0% znači bez popusta.</span></div><AdminField label="Osnovni lager" type="number" value={String(form.stock)} onChange={(value) => setForm({ ...form, stock: Math.max(0, Number(value || 0)) })} required /><AdminField label="Težina za dostavu (g)" type="number" value={String(form.shippingWeightGrams)} onChange={(value) => setForm({ ...form, shippingWeightGrams: Math.max(1, Math.min(31500, Number(value || 500))) })} required /><AdminField label="Fiskalna poreska oznaka" value={form.fiscalTaxLabel} onChange={(value) => setForm({ ...form, fiscalTaxLabel: value })} required /></div>

      <div className="rounded-xl border border-brand-500/25 bg-brand-500/[0.045] p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2"><Star size={16} className="text-brand-500" fill={form.isFeatured ? "currentColor" : "none"} /><p className="text-sm font-black text-[var(--admin-text)]">Izdvojeni proizvod na početnoj</p></div>
            <p className="mt-1 text-xs leading-5 text-[var(--admin-faint)]">Uključi da se proizvod pojavi u sekciji „Izdvojeni proizvodi“. Posebna slika za tu karticu dodaje se ispod i ne koristi se u katalogu ni na stranici proizvoda.</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3">
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} className="h-4 w-4 accent-orange-500" />
            <span className="text-xs font-black text-[var(--admin-text)]">{form.isFeatured ? "Izdvojen" : "Nije izdvojen"}</span>
          </label>
        </div>
        <div className="mt-4 max-w-[220px]">
          <AdminField label="Redosled na početnoj" type="number" value={String(form.featuredSortOrder)} onChange={(value) => setForm({ ...form, featuredSortOrder: Math.max(0, Math.min(10000, Number(value || 0))) })} placeholder="0" />
          <p className="mt-1 text-[10px] leading-4 text-[var(--admin-faint)]">Manji broj ide ranije. Prikazuje se najviše 6 označenih proizvoda.</p>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] p-4"><p className="text-sm font-black text-[var(--admin-text)]">Kategorije</p><p className="mt-1 text-xs text-[var(--admin-faint)]">Jedan proizvod može da bude u više kategorija. Prva kategorija je primarna.</p><div className="mt-3 flex flex-wrap gap-2">{form.categories.map((category) => <span key={category} className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1.5 text-xs font-bold text-brand-700 dark:text-brand-300">{category}<button type="button" onClick={() => setForm((current) => ({ ...current, categories: current.categories.filter((item) => item !== category), subcategories: current.subcategories.filter(item => item.category !== category) }))}><X size={13} /></button></span>)}</div><div className="mt-3 flex gap-2"><input value={categoryInput} onChange={(e) => setCategoryInput(e.target.value)} onKeyDown={onCategoryKey} list="admin-categories" placeholder="npr. Wafters" className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 text-sm text-[var(--admin-text)] outline-none focus:border-brand-500/60" /><button type="button" onClick={() => addCategory()} className="h-11 rounded-xl border border-brand-500/35 bg-brand-500/10 px-4 text-xs font-black text-brand-400">Dodaj</button></div><datalist id="admin-categories">{knownCategories.map((category) => <option key={category} value={category} />)}</datalist></div>

      <div className="grid gap-4">
        <label className="block"><span className="mb-2 block text-xs font-bold text-[var(--admin-muted)]">Kratki opis</span><span className="mb-2 block text-[11px] leading-5 text-[var(--admin-faint)]">Prikazuje se odmah ispod cene na stranici proizvoda. Neka bude kratak i prodajan.</span><textarea value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value.slice(0, 600) })} rows={3} maxLength={600} placeholder="Kratak opis proizvoda, namena i glavna prednost..." className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-3 text-sm leading-6 text-[var(--admin-text)] outline-none placeholder:text-[var(--admin-faint)] focus:border-brand-500/60" /><span className="mt-1 block text-right text-[10px] font-bold text-[var(--admin-faint)]">{form.shortDescription.length}/600</span></label>
        <label className="block"><span className="mb-2 block text-xs font-bold text-[var(--admin-muted)]">Pun opis</span><span className="mb-2 block text-[11px] leading-5 text-[var(--admin-faint)]">Detaljan opis koji se prikazuje u posebnom delu ispod glavnih informacija proizvoda.</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={7} className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-3 text-sm leading-6 text-[var(--admin-text)] outline-none focus:border-brand-500/60" /></label>
      </div>

      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] p-4">
        <p className="text-sm font-black text-[var(--admin-text)]">Podkategorije</p>
        <p className="mt-1 text-xs text-[var(--admin-faint)]">Izaberi glavnu kategoriju i dodaj podkategoriju, na primer Wafters → Premium. Podkategorije se čuvaju zajedno sa proizvodom.</p>
        <div className="mt-3 flex flex-wrap gap-2">{form.subcategories.map(item => <span key={JSON.stringify(item)} className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 px-3 py-1.5 text-xs text-[var(--admin-text)]">{item.category} → {item.name}<button type="button" aria-label={`Ukloni podkategoriju ${item.name}`} onClick={() => setForm(current => ({ ...current, subcategories: current.subcategories.filter(s => s.category !== item.category || s.name !== item.name) }))}><X size={13} /></button></span>)}</div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <select aria-label="Glavna kategorija podkategorije" value={selectedParent} onChange={e => setSubcategoryParent(e.target.value)} className="h-11 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)]">{!form.categories.length && <option value="">Prvo dodaj glavnu kategoriju</option>}{form.categories.map(category => <option key={category} value={category}>{category}</option>)}</select>
          <input aria-label="Naziv podkategorije" maxLength={80} list="admin-subcategories" value={subcategoryInput} onChange={e => setSubcategoryInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addSubcategory(); } }} placeholder="npr. Premium" className="h-11 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)]" />
          <button type="button" disabled={!selectedParent || saving} onClick={addSubcategory} className="h-11 rounded-xl border border-brand-500/35 px-4 text-xs font-black text-brand-400 disabled:opacity-50">Dodaj podkategoriju</button>
        </div>
        <datalist id="admin-subcategories">{knownSubcategories.filter(item => item.category === selectedParent).map(item => <option key={JSON.stringify(item)} value={item.name} />)}</datalist>
      </div>
      <div className="rounded-xl border border-brand-500/20 bg-brand-500/[0.045] p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-black text-[var(--admin-text)]">Varijante</p><p className="mt-1 text-xs text-[var(--admin-faint)]">Svaka aroma / veličina / pakovanje može da ima svoj SKU, cenu i lager. Ako proizvod ima varijante, dodaj i originalnu opciju kao varijantu (npr. 10mm), ne samo novu 8mm opciju.</p></div><button type="button" onClick={() => setVariants((current) => [...current, emptyVariant()])} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-3 text-xs font-black text-black"><Plus size={15} /> Dodaj varijantu</button></div>
        <div className="mt-4 space-y-3">{variants.map((variant, index) => <div key={variant.id} className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><AdminField label="SKU varijante" value={variant.sku} onChange={(value) => updateVariantLocal(variant.id, { sku: value })} required /><AdminField label="Aroma" value={variant.aroma ?? ""} onChange={(value) => updateVariantLocal(variant.id, { aroma: value || null })} placeholder="Pineapple Banana" /><AdminField label="Veličina" value={variant.size ?? ""} onChange={(value) => updateVariantLocal(variant.id, { size: value || null })} placeholder="8mm" /><AdminField label="Pakovanje" value={variant.packageLabel ?? ""} onChange={(value) => updateVariantLocal(variant.id, { packageLabel: value || null })} placeholder="50g" /><AdminField label="Cena (RSD)" value={variant.price} onChange={(value) => updateVariantLocal(variant.id, { price: value })} required /><AdminField label="Lager" type="number" value={String(variant.stock)} onChange={(value) => updateVariantLocal(variant.id, { stock: Math.max(0, Number(value || 0)) })} required /></div><div className="mt-3 flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--admin-faint)]">Varijanta {index + 1}</span><button type="button" disabled={saving || removingVariantId !== null} onClick={() => { void removeVariant(variant); }} className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-400 hover:text-rose-300"><Trash2 size={14} /> {removingVariantId === variant.id ? "Uklanjanje…" : "Ukloni"}</button></div></div>)}</div>
      </div>

      {product?.id ? <WholesaleRuleEditor productId={product.id} variants={variants.filter(v => !v.isNew)} /> : <p className="text-sm text-[var(--admin-muted)]">Prvo sačuvajte proizvod i varijante, zatim ga ponovo otvorite da podesite B2B cene i pakovanja.</p>}
      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] p-4">
        <div>
          <p className="text-sm font-black text-[var(--admin-text)]">Fotografije</p>
          <p className="mt-1 text-xs leading-5 text-[var(--admin-faint)]">LIGHT i DARK tema imaju odvojene naslovne slike i galerije. Posebna slika za početnu koristi se samo u sekciji „Izdvojeni proizvodi“ i ne ulazi u regularnu galeriju.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3">
              <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-[var(--admin-muted)]">LIGHT fotografije</p>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] px-3 text-xs font-black text-[var(--admin-soft)] hover:border-brand-500/50 hover:text-brand-400">
                  <ImagePlus size={15} /> Naslovna
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files, 0, "light"); e.currentTarget.value = ""; }} />
                </label>
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 text-xs font-black text-brand-400">
                  <ImagePlus size={15} /> {uploading ? "Upload..." : "Dodaj galeriju"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files, undefined, "light"); e.currentTarget.value = ""; }} />
                </label>
              </div>
            </div>
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3">
              <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-[var(--admin-muted)]">DARK fotografije</p>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-subtle)] px-3 text-xs font-black text-[var(--admin-soft)] hover:border-brand-500/50 hover:text-brand-400">
                  <ImagePlus size={15} /> Naslovna
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files, 1, "dark"); e.currentTarget.value = ""; }} />
                </label>
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 text-xs font-black text-brand-400">
                  <ImagePlus size={15} /> {uploading ? "Upload..." : "Dodaj galeriju"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files, undefined, "dark"); e.currentTarget.value = ""; }} />
                </label>
              </div>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-brand-500/30 bg-brand-500/[0.055] p-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-400">POSEBNA SLIKA · IZDVOJENI PROIZVODI</p>
                <p className="mt-1 text-[11px] leading-5 text-[var(--admin-faint)]">Ova fotografija se prikazuje samo na početnoj. Ako je nema, koristi se regularna naslovna slika proizvoda.</p>
              </div>
              <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-brand-500 px-3 text-xs font-black text-black transition hover:bg-brand-400">
                <ImagePlus size={15} /> {images.some((image) => image.displayTheme === "featured") || pendingImages.some((image) => image.displayTheme === "featured") ? "Zameni sliku" : "Dodaj sliku"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files, 0, "featured"); e.currentTarget.value = ""; }} />
              </label>
            </div>
          </div>
        </div>

        {pendingImages.length > 0 ? (
          <div className="mt-4">
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-brand-400">Spremno za upload pri čuvanju</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pendingImages.map((image, index) => (
                <div key={image.id} className="group relative overflow-hidden rounded-xl border border-brand-500/30 bg-white">
                  <img src={image.previewUrl} alt="Pregled nove fotografije" className="aspect-square w-full object-cover" />
                  <span className="absolute bottom-2 left-2 rounded-md bg-black/75 px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white">{image.displayTheme === "featured" ? "POČETNA · izdvojeno" : image.sortOrder === 0 && image.displayTheme === "light" ? "LIGHT naslovna" : image.sortOrder === 1 && image.displayTheme === "dark" ? "DARK naslovna" : image.displayTheme === "light" ? "LIGHT galerija" : image.displayTheme === "dark" ? "DARK galerija" : "Galerija · obe teme"}</span>
                  <button type="button" onClick={() => removePendingImage(image.id)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-black/70 text-white" aria-label="Ukloni fotografiju"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {images.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.map((image) => (
              <div key={image.id} className="group relative overflow-hidden rounded-xl border border-[var(--admin-border)] bg-white">
                <img src={image.imageUrl} alt={image.altText || form.name} className="aspect-square w-full object-cover" />
                <span className="absolute bottom-2 left-2 rounded-md bg-black/75 px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white">{image.displayTheme === "featured" ? "POČETNA · izdvojeno" : image.sortOrder === 0 && image.displayTheme === "light" ? "LIGHT naslovna" : image.sortOrder === 1 && image.displayTheme === "dark" ? "DARK naslovna" : image.displayTheme === "light" ? "LIGHT galerija" : image.displayTheme === "dark" ? "DARK galerija" : "Galerija · obe teme"}</span>
                <button type="button" onClick={async () => { const targetProductId = product?.id ?? createdProductId; if (!targetProductId) return; await deleteProductImage(targetProductId, image.id); setImages((current) => current.filter((item) => item.id !== image.id)); }} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-black/70 text-white" aria-label="Obriši fotografiju"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex justify-end gap-3 border-t border-[var(--admin-border)] pt-5"><button type="button" onClick={onClose} className="h-11 rounded-xl border border-[var(--admin-border)] px-5 text-sm font-bold text-[var(--admin-muted)]">Otkaži</button><button type="submit" disabled={saving || removingVariantId !== null} className="h-11 rounded-xl bg-brand-500 px-6 text-sm font-black text-black hover:bg-brand-600 disabled:opacity-50">{saving ? "Čuvanje..." : "Sačuvaj proizvod"}</button></div>
    </form>}
  </aside></div>;
}

function AdminField({ label, value, onChange, type = "text", required = false, placeholder, className = "" }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; placeholder?: string; className?: string }) { return <label className={`block ${className}`}><span className="mb-2 block text-xs font-bold text-[var(--admin-muted)]">{label}{required ? <span className="text-brand-500"> *</span> : null}</span><input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder={placeholder} className="h-11 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 text-sm text-[var(--admin-text)] outline-none placeholder:text-[var(--admin-faint)] focus:border-brand-500/60" /></label>; }

import { ImagePlus, PackagePlus, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  adminErrorMessage,
  createProduct,
  createProductVariant,
  deactivateProductVariant,
  deleteProductImage,
  deleteProductPermanently,
  getAdminProducts,
  getProductById,
  getProductImages,
  setProductActive,
  updateProduct,
  updateProductStock,
  updateProductVariant,
  uploadProductImage,
  type AdminProduct,
  type AdminProductVariant,
  type ProductImageRecord,
} from "@/features/admin/admin.service";
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminStatus } from "@/features/admin/components/AdminUi";

const emptyForm = { sku: "", name: "", price: "", description: "", stock: 0, shippingWeightGrams: 500, categories: [] as string[], fiscalTaxLabel: "A" };
type VariantDraft = Omit<AdminProductVariant, "productId" | "isActive"> & { id: number; isNew?: boolean };
type PendingImage = { id: string; file: File; previewUrl: string; sortOrder: number };
const emptyVariant = (): VariantDraft => ({ id: -Date.now(), sku: "", aroma: null, size: null, packageLabel: null, price: "", stock: 0, sortOrder: 0, isNew: true });

export function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [search, setSearch] = useState("");
  const [stockState, setStockState] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AdminProduct | null | "new">(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deletingProductId, setDeletingProductId] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true); setError("");
    getAdminProducts({ page: 1, pageSize: 100, ...(search.trim() ? { search: search.trim() } : {}), ...(stockState !== "all" ? { stockState } : {}) })
      .then((data) => setProducts(data.products)).catch((e) => setError(adminErrorMessage(e))).finally(() => setLoading(false));
  }, [refreshKey, search, stockState]);

  const categories = useMemo(() => Array.from(new Set(products.flatMap((item) => item.categories?.length ? item.categories : [item.category]).filter(Boolean))).sort(), [products]);

  return <>
    <AdminPageHeader title="Proizvodi" description="Dodavanje proizvoda, više kategorija, varijante/arome, zaseban SKU, cena i lager po varijanti." actions={<button type="button" onClick={() => setEditing("new")} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-black text-white transition hover:bg-brand-600"><PackagePlus size={17} /> Dodaj proizvod</button>} />

    <AdminPanel className="mb-5 p-4"><div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
      <label className="flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] px-3"><Search size={16} className="text-white/35" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pretraži naziv, SKU..." className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/28" /></label>
      <select value={stockState} onChange={(e) => setStockState(e.target.value)} className="h-11 rounded-xl border border-white/10 bg-[#11181d] px-3 text-sm text-white outline-none focus:border-brand-500"><option value="all">Sve zalihe</option><option value="in_stock">Na stanju</option><option value="low_stock">Niska zaliha</option><option value="out_of_stock">Nema na stanju</option></select>
      <button type="button" onClick={() => setRefreshKey((v) => v + 1)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-bold text-white/65 hover:border-brand-500 hover:text-brand-500"><RefreshCw size={16} /> Osveži</button>
    </div></AdminPanel>

    {error ? <AdminError message={error} /> : null}{loading ? <AdminLoading /> : null}
    {!loading && !error ? <AdminPanel className="overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b border-white/10 bg-white/[0.025] text-[10px] uppercase tracking-[0.16em] text-white/35"><tr><th className="px-5 py-4">Proizvod</th><th className="px-4 py-4">Kategorija</th><th className="px-4 py-4">Cena</th><th className="px-4 py-4">Lager</th><th className="px-4 py-4">Status</th><th className="px-5 py-4 text-right">Akcija</th></tr></thead><tbody className="divide-y divide-white/[0.07]">
      {products.map((product) => <tr key={product.id} className="transition hover:bg-white/[0.018]"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="grid h-12 w-12 flex-none place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] text-[10px] font-black text-white/25">{product.image ? <img src={product.image} alt="" className="h-full w-full object-cover" /> : "AM"}</div><div><p className="max-w-[340px] font-bold text-white">{product.name}</p><p className="mt-1 text-[11px] text-white/36">SKU: {product.sku}</p></div></div></td><td className="px-4 py-4 text-white/55">{product.category}</td><td className="px-4 py-4 font-black text-brand-400">{product.price} RSD</td><td className="px-4 py-4"><span className={product.stock <= 5 ? "font-black text-amber-300" : "font-bold text-white/70"}>{product.stock}</span></td><td className="px-4 py-4"><AdminStatus value={product.isActive} /></td><td className="px-5 py-4"><div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(product)} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-white/55 transition hover:border-brand-500 hover:text-brand-500" title="Izmeni proizvod"><Pencil size={15} /></button><button type="button" onClick={async () => { try { await setProductActive(product.id, !product.isActive); setRefreshKey((v) => v + 1); } catch (e) { setError(adminErrorMessage(e)); } }} className="h-9 rounded-xl border border-white/10 px-3 text-xs font-bold text-white/55 transition hover:border-brand-500 hover:text-brand-500">{product.isActive ? "Deaktiviraj" : "Aktiviraj"}</button><button type="button" disabled={deletingProductId === product.id} onClick={async () => { const confirmed = window.confirm(`Trajno obrisati proizvod "${product.name}"?\n\nOvo se ne može poništiti.`); if (!confirmed) return; try { setDeletingProductId(product.id); setError(""); await deleteProductPermanently(product.id); setProducts((current) => current.filter((item) => item.id !== product.id)); } catch (e) { setError(adminErrorMessage(e)); } finally { setDeletingProductId(null); } }} className="grid h-9 w-9 place-items-center rounded-xl border border-rose-500/25 text-rose-400 transition hover:border-rose-400 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-wait disabled:opacity-45" title="Trajno obriši proizvod" aria-label={`Trajno obriši ${product.name}`}><Trash2 size={15} /></button></div></td></tr>)}
    </tbody></table></div>{products.length === 0 ? <p className="p-8 text-center text-sm text-white/40">Nema proizvoda za izabrane filtere.</p> : null}</AdminPanel> : null}

    {editing ? <ProductEditor product={editing === "new" ? null : editing} knownCategories={categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setRefreshKey((v) => v + 1); }} /> : null}
  </>;
}

function ProductEditor({ product, knownCategories, onClose, onSaved }: { product: AdminProduct | null; knownCategories: string[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(emptyForm);
  const [categoryInput, setCategoryInput] = useState("");
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [images, setImages] = useState<ProductImageRecord[]>([]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [createdProductId, setCreatedProductId] = useState<number | null>(null);
  const [loading, setLoading] = useState(Boolean(product));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!product) { setForm(emptyForm); setVariants([]); setImages([]); setCreatedProductId(null); setLoading(false); return; }
    Promise.all([getProductById(product.id), getProductImages(product.id)])
      .then(([details, productImages]) => {
        setForm({ sku: details.sku, name: details.name, price: details.price, description: details.description ?? "", stock: details.stock, shippingWeightGrams: details.shippingWeightGrams ?? 500, categories: details.categories?.length ? details.categories : [details.category], fiscalTaxLabel: details.fiscalTaxLabel ?? "A" });
        setVariants((details.variants ?? []).map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          aroma: variant.aroma,
          size: variant.size,
          packageLabel: variant.packageLabel,
          price: variant.price,
          stock: variant.stock,
          sortOrder: variant.sortOrder,
          isNew: false,
        })));
        setImages(productImages);
      }).catch((e) => setError(adminErrorMessage(e))).finally(() => setLoading(false));
  }, [product]);

  const addCategory = (raw = categoryInput) => {
    const value = raw.trim(); if (!value) return;
    setForm((current) => ({ ...current, categories: Array.from(new Set([...current.categories, value])) })); setCategoryInput("");
  };
  const onCategoryKey = (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addCategory(); } };
  const updateVariantLocal = (id: number, patch: Partial<VariantDraft>) => setVariants((current) => current.map((variant) => variant.id === id ? { ...variant, ...patch } : variant));

  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      if (!form.categories.length) throw new Error("Dodaj bar jednu kategoriju.");

      let targetProductId = product?.id ?? createdProductId;
      if (!targetProductId) {
        const created = await createProduct({
          sku: form.sku,
          name: form.name,
          price: form.price,
          description: form.description.trim() || null,
          stock: Number(form.stock),
          shippingWeightGrams: Number(form.shippingWeightGrams),
          category: form.categories[0],
          categories: form.categories,
          fiscalTaxLabel: form.fiscalTaxLabel,
        });
        targetProductId = created.id;
        setCreatedProductId(created.id);
      } else {
        await updateProduct(targetProductId, {
          sku: form.sku,
          name: form.name,
          price: form.price,
          description: form.description.trim() || null,
          shippingWeightGrams: Number(form.shippingWeightGrams),
          category: form.categories[0],
          categories: form.categories,
          fiscalTaxLabel: form.fiscalTaxLabel,
        });
        await updateProductStock(targetProductId, Number(form.stock));
      }

      for (const [index, variant] of variants.entries()) {
        const payload = {
          sku: variant.sku,
          aroma: variant.aroma,
          size: variant.size,
          packageLabel: variant.packageLabel,
          price: variant.price || form.price,
          stock: Number(variant.stock),
          sortOrder: index,
        };
        if (variant.isNew) {
          if (!variant.sku.trim()) continue;
          const createdVariant = await createProductVariant(targetProductId, payload);
          updateVariantLocal(variant.id, { id: createdVariant.id, isNew: false });
        } else {
          await updateProductVariant(targetProductId, variant.id, payload);
        }
      }

      if (pendingImages.length) {
        const queue = [...pendingImages];
        for (let index = 0; index < queue.length; index += 1) {
          const pending = queue[index];
          try {
            const image = await uploadProductImage(targetProductId, pending.file, form.name, pending.sortOrder);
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

  async function handleFiles(files?: FileList | null, forcedSortOrder?: 0 | 1) {
    if (!files?.length) return;
    const selected = Array.from(files);
    const invalid = selected.find((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type));
    if (invalid) { setError("Dozvoljene su JPEG, PNG i WebP slike."); return; }

    const targetProductId = product?.id ?? createdProductId;
    const maxExistingSort = Math.max(1, ...images.map((image) => image.sortOrder), ...pendingImages.map((image) => image.sortOrder));
    const staged = selected.map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
      sortOrder: forcedSortOrder ?? maxExistingSort + 1 + index,
    }));

    if (!targetProductId) {
      setPendingImages((current) => {
        const next = forcedSortOrder === undefined
          ? [...current, ...staged]
          : [...current.filter((image) => image.sortOrder !== forcedSortOrder), staged[0]];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      setError("");
      return;
    }

    setUploading(true); setError("");
    try {
      if (forcedSortOrder !== undefined) {
        const existingCover = images.find((image) => image.sortOrder === forcedSortOrder);
        if (existingCover) {
          await deleteProductImage(targetProductId, existingCover.id);
          setImages((current) => current.filter((image) => image.id !== existingCover.id));
        }
        const image = await uploadProductImage(targetProductId, selected[0], form.name || product?.name || "", forcedSortOrder);
        setImages((current) => [...current.filter((item) => item.sortOrder !== forcedSortOrder), image].sort((a, b) => a.sortOrder - b.sortOrder));
      } else {
        for (const item of staged) {
          const image = await uploadProductImage(targetProductId, item.file, form.name || product?.name || "", item.sortOrder);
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

  return <div className="fixed inset-0 z-[100]"><button type="button" className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-label="Zatvori editor" /><aside className="absolute inset-y-0 right-0 w-full max-w-[820px] overflow-y-auto border-l border-white/10 bg-[#0c1115] shadow-2xl">
    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0c1115]/95 px-5 py-4 backdrop-blur-xl sm:px-7"><div><p className="text-[10px] font-black uppercase tracking-[0.22em] text-brand-500">{product ? `PROIZVOD #${product.id}` : "NOVI PROIZVOD"}</p><h2 className="mt-1 text-xl font-black text-white">{product ? "Izmeni proizvod" : "Dodaj proizvod"}</h2></div><button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/60 hover:border-brand-500 hover:text-brand-500"><X size={18} /></button></div>
    {loading ? <AdminLoading /> : <form onSubmit={submit} className="space-y-6 p-5 sm:p-7">{error ? <AdminError message={error} /> : null}
      <div className="grid gap-4 sm:grid-cols-2"><AdminField label="Naziv proizvoda" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required className="sm:col-span-2" /><AdminField label="Osnovni SKU" value={form.sku} onChange={(value) => setForm({ ...form, sku: value })} required /><AdminField label="Osnovna cena (RSD)" value={form.price} onChange={(value) => setForm({ ...form, price: value })} required placeholder="590.00" /><AdminField label="Osnovni lager" type="number" value={String(form.stock)} onChange={(value) => setForm({ ...form, stock: Math.max(0, Number(value || 0)) })} required /><AdminField label="Težina za dostavu (g)" type="number" value={String(form.shippingWeightGrams)} onChange={(value) => setForm({ ...form, shippingWeightGrams: Math.max(1, Math.min(31500, Number(value || 500))) })} required /><AdminField label="Fiskalna poreska oznaka" value={form.fiscalTaxLabel} onChange={(value) => setForm({ ...form, fiscalTaxLabel: value })} required /></div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4"><p className="text-sm font-black text-white">Kategorije</p><p className="mt-1 text-xs text-white/38">Jedan proizvod može da bude u više kategorija. Prva kategorija je primarna.</p><div className="mt-3 flex flex-wrap gap-2">{form.categories.map((category) => <span key={category} className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1.5 text-xs font-bold text-brand-300">{category}<button type="button" onClick={() => setForm((current) => ({ ...current, categories: current.categories.filter((item) => item !== category) }))}><X size={13} /></button></span>)}</div><div className="mt-3 flex gap-2"><input value={categoryInput} onChange={(e) => setCategoryInput(e.target.value)} onKeyDown={onCategoryKey} list="admin-categories" placeholder="npr. Wafters" className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#11181d] px-4 text-sm text-white outline-none focus:border-brand-500" /><button type="button" onClick={() => addCategory()} className="h-11 rounded-xl border border-brand-500/35 bg-brand-500/10 px-4 text-xs font-black text-brand-400">Dodaj</button></div><datalist id="admin-categories">{knownCategories.map((category) => <option key={category} value={category} />)}</datalist></div>

      <label className="block"><span className="mb-2 block text-xs font-bold text-white/65">Opis</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={5} className="w-full rounded-xl border border-white/10 bg-[#11181d] px-4 py-3 text-sm leading-6 text-white outline-none focus:border-brand-500" /></label>

      <div className="rounded-2xl border border-brand-500/20 bg-brand-500/[0.045] p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-black text-white">Varijante</p><p className="mt-1 text-xs text-white/40">Svaka aroma / veličina / pakovanje može da ima svoj SKU, cenu i lager. Ako proizvod ima varijante, dodaj i originalnu opciju kao varijantu (npr. 10mm), ne samo novu 8mm opciju.</p></div><button type="button" onClick={() => setVariants((current) => [...current, emptyVariant()])} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-3 text-xs font-black text-white"><Plus size={15} /> Dodaj varijantu</button></div>
        <div className="mt-4 space-y-3">{variants.map((variant, index) => <div key={variant.id} className="rounded-xl border border-white/10 bg-[#0f1519] p-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><AdminField label="SKU varijante" value={variant.sku} onChange={(value) => updateVariantLocal(variant.id, { sku: value })} required /><AdminField label="Aroma" value={variant.aroma ?? ""} onChange={(value) => updateVariantLocal(variant.id, { aroma: value || null })} placeholder="Pineapple Banana" /><AdminField label="Veličina" value={variant.size ?? ""} onChange={(value) => updateVariantLocal(variant.id, { size: value || null })} placeholder="8mm" /><AdminField label="Pakovanje" value={variant.packageLabel ?? ""} onChange={(value) => updateVariantLocal(variant.id, { packageLabel: value || null })} placeholder="50g" /><AdminField label="Cena (RSD)" value={variant.price} onChange={(value) => updateVariantLocal(variant.id, { price: value })} required /><AdminField label="Lager" type="number" value={String(variant.stock)} onChange={(value) => updateVariantLocal(variant.id, { stock: Math.max(0, Number(value || 0)) })} required /></div><div className="mt-3 flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/25">Varijanta {index + 1}</span><button type="button" onClick={async () => { const targetProductId = product?.id ?? createdProductId; if (!variant.isNew && targetProductId) await deactivateProductVariant(targetProductId, variant.id); setVariants((current) => current.filter((item) => item.id !== variant.id)); }} className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-400 hover:text-rose-300"><Trash2 size={14} /> Ukloni</button></div></div>)}</div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        <div>
          <p className="text-sm font-black text-white">Fotografije</p>
          <p className="mt-1 text-xs leading-5 text-white/38">Možeš imati posebnu naslovnu sliku za svaku temu. Ako DARK naslovna nije dodata, koristiće se LIGHT slika. Ostale slike su galerija proizvoda.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-white/[0.035] px-3 text-xs font-black text-white/75 hover:border-brand-500/50 hover:text-brand-400">
              <ImagePlus size={15} /> LIGHT naslovna
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files, 0); e.currentTarget.value = ""; }} />
            </label>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-white/[0.035] px-3 text-xs font-black text-white/75 hover:border-brand-500/50 hover:text-brand-400">
              <ImagePlus size={15} /> DARK naslovna
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files, 1); e.currentTarget.value = ""; }} />
            </label>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 text-xs font-black text-brand-400">
              <ImagePlus size={15} /> {uploading ? "Upload..." : "Dodaj u galeriju"}
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading || saving} onChange={(e) => { void handleFiles(e.target.files); e.currentTarget.value = ""; }} />
            </label>
          </div>
        </div>

        {pendingImages.length > 0 ? (
          <div className="mt-4">
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-brand-400">Spremno za upload pri čuvanju</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pendingImages.map((image, index) => (
                <div key={image.id} className="group relative overflow-hidden rounded-xl border border-brand-500/30 bg-white">
                  <img src={image.previewUrl} alt="Pregled nove fotografije" className="aspect-square w-full object-cover" />
                  <span className="absolute bottom-2 left-2 rounded-md bg-black/75 px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white">{image.sortOrder === 0 ? "LIGHT naslovna" : image.sortOrder === 1 ? "DARK naslovna" : "Galerija"}</span>
                  <button type="button" onClick={() => removePendingImage(image.id)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-black/70 text-white" aria-label="Ukloni fotografiju"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {images.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.map((image) => (
              <div key={image.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-white">
                <img src={image.imageUrl} alt={image.altText || form.name} className="aspect-square w-full object-cover" />
                <span className="absolute bottom-2 left-2 rounded-md bg-black/75 px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white">{image.sortOrder === 0 ? "LIGHT naslovna" : image.sortOrder === 1 ? "DARK naslovna" : "Galerija"}</span>
                <button type="button" onClick={async () => { const targetProductId = product?.id ?? createdProductId; if (!targetProductId) return; await deleteProductImage(targetProductId, image.id); setImages((current) => current.filter((item) => item.id !== image.id)); }} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-black/70 text-white" aria-label="Obriši fotografiju"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex justify-end gap-3 border-t border-white/10 pt-5"><button type="button" onClick={onClose} className="h-11 rounded-xl border border-white/10 px-5 text-sm font-bold text-white/60">Otkaži</button><button type="submit" disabled={saving} className="h-11 rounded-xl bg-brand-500 px-6 text-sm font-black text-white hover:bg-brand-600 disabled:opacity-50">{saving ? "Čuvanje..." : "Sačuvaj proizvod"}</button></div>
    </form>}
  </aside></div>;
}

function AdminField({ label, value, onChange, type = "text", required = false, placeholder, className = "" }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; placeholder?: string; className?: string }) { return <label className={`block ${className}`}><span className="mb-2 block text-xs font-bold text-white/65">{label}{required ? <span className="text-brand-500"> *</span> : null}</span><input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder={placeholder} className="h-11 w-full rounded-xl border border-white/10 bg-[#11181d] px-4 text-sm text-white outline-none placeholder:text-white/25 focus:border-brand-500" /></label>; }

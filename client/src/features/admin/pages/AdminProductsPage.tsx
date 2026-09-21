import { ExternalLink, ImagePlus, PackagePlus, Pencil, RefreshCw, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  adminErrorMessage,
  createProduct,
  deleteProductImage,
  getAdminProducts,
  getProductById,
  getProductImages,
  setProductActive,
  updateProduct,
  updateProductStock,
  uploadProductImage,
  type AdminProduct,
  type ProductImageRecord,
} from "@/features/admin/admin.service";
import { amSourceImages } from "@/features/admin/amSourceImages";
import { AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminStatus } from "@/features/admin/components/AdminUi";

const emptyForm = {
  sku: "",
  name: "",
  price: "",
  description: "",
  stock: 0,
  category: "",
  fiscalTaxLabel: "A",
};

export function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [search, setSearch] = useState("");
  const [stockState, setStockState] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AdminProduct | null | "new">(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError("");
    getAdminProducts({ page: 1, pageSize: 100, ...(search.trim() ? { search: search.trim() } : {}), ...(stockState !== "all" ? { stockState } : {}) })
      .then((data) => setProducts(data.products))
      .catch((e) => setError(adminErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [refreshKey, search, stockState]);

  const categories = useMemo(() => Array.from(new Set(products.map((item) => item.category).filter(Boolean))).sort(), [products]);

  return (
    <>
      <AdminPageHeader
        title="Proizvodi"
        description="Ovo je pravi admin UI za tvoj postojeći API: dodavanje proizvoda, izmena podataka, lager, aktivacija i upload fotografija."
        actions={
          <button type="button" onClick={() => setEditing("new")} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-black text-white transition hover:bg-brand-600">
            <PackagePlus size={17} /> Dodaj proizvod
          </button>
        }
      />

      <AdminPanel className="mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
          <label className="flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] px-3">
            <Search size={16} className="text-white/35" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pretraži naziv, SKU..." className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/28" />
          </label>
          <select value={stockState} onChange={(e) => setStockState(e.target.value)} className="h-11 rounded-xl border border-white/10 bg-[#11181d] px-3 text-sm text-white outline-none focus:border-brand-500">
            <option value="all">Sve zalihe</option>
            <option value="in_stock">Na stanju</option>
            <option value="low_stock">Niska zaliha</option>
            <option value="out_of_stock">Nema na stanju</option>
          </select>
          <button type="button" onClick={() => setRefreshKey((v) => v + 1)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-bold text-white/65 hover:border-brand-500 hover:text-brand-500">
            <RefreshCw size={16} /> Osveži
          </button>
        </div>
      </AdminPanel>

      {error ? <AdminError message={error} /> : null}
      {loading ? <AdminLoading /> : null}

      {!loading && !error ? (
        <AdminPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.025] text-[10px] uppercase tracking-[0.16em] text-white/35">
                <tr>
                  <th className="px-5 py-4">Proizvod</th>
                  <th className="px-4 py-4">Kategorija</th>
                  <th className="px-4 py-4">Cena</th>
                  <th className="px-4 py-4">Lager</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Akcija</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {products.map((product) => (
                  <tr key={product.id} className="transition hover:bg-white/[0.018]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-12 w-12 flex-none place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] text-[10px] font-black text-white/25">
                          {product.image ? <img src={product.image} alt="" className="h-full w-full object-cover" /> : "AM"}
                        </div>
                        <div>
                          <p className="max-w-[340px] font-bold text-white">{product.name}</p>
                          <p className="mt-1 text-[11px] text-white/36">SKU: {product.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-white/55">{product.category}</td>
                    <td className="px-4 py-4 font-black text-brand-400">{product.price} RSD</td>
                    <td className="px-4 py-4"><span className={product.stock <= 5 ? "font-black text-amber-300" : "font-bold text-white/70"}>{product.stock}</span></td>
                    <td className="px-4 py-4"><AdminStatus value={product.isActive} /></td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setEditing(product)} className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-white/55 transition hover:border-brand-500 hover:text-brand-500" aria-label="Izmeni proizvod"><Pencil size={15} /></button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await setProductActive(product.id, !product.isActive);
                              setRefreshKey((v) => v + 1);
                            } catch (e) {
                              setError(adminErrorMessage(e));
                            }
                          }}
                          className="h-9 rounded-xl border border-white/10 px-3 text-xs font-bold text-white/55 transition hover:border-brand-500 hover:text-brand-500"
                        >
                          {product.isActive ? "Deaktiviraj" : "Aktiviraj"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {products.length === 0 ? <p className="p-8 text-center text-sm text-white/40">Nema proizvoda za izabrane filtere.</p> : null}
        </AdminPanel>
      ) : null}

      <section className="mt-7">
        <div className="mb-4">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-brand-500">MIGRACIJA SLIKA</p>
          <h2 className="mt-2 text-xl font-black text-white">Proverene AM slike sa postojećeg sajta</h2>
          <p className="mt-2 max-w-3xl text-xs leading-5 text-white/42">Ovde su samo fotografije Angling Master proizvoda koje su proverene na anglingmaster.rs. Nisu dodate slike uvezenih brendova. Za produkciju ih prebaci kroz upload u tvoj storage, umesto trajnog hotlinkovanja starog sajta.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {amSourceImages.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#0f1519]">
              <div className="aspect-square bg-white p-3">
                <img src={item.imageUrl} alt={item.label} className="h-full w-full object-contain" loading="lazy" />
              </div>
              <div className="p-4">
                <p className="text-xs font-black text-white">{item.label}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-white/35">{item.productGroup}</p>
                <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-brand-500 hover:text-brand-400">Izvor <ExternalLink size={13} /></a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {editing ? (
        <ProductEditor
          product={editing === "new" ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setRefreshKey((v) => v + 1);
          }}
        />
      ) : null}
    </>
  );
}

function ProductEditor({ product, categories, onClose, onSaved }: { product: AdminProduct | null; categories: string[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState<ProductImageRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(product));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!product) {
      setForm(emptyForm);
      setLoading(false);
      return;
    }

    Promise.all([getProductById(product.id), getProductImages(product.id)])
      .then(([details, productImages]) => {
        setForm({
          sku: details.sku,
          name: details.name,
          price: details.price,
          description: details.description ?? "",
          stock: details.stock,
          category: details.category,
          fiscalTaxLabel: details.fiscalTaxLabel ?? "A",
        });
        setImages(productImages);
      })
      .catch((e) => setError(adminErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [product]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (!product) {
        await createProduct({ ...form, description: form.description.trim() || null });
      } else {
        await updateProduct(product.id, {
          sku: form.sku,
          name: form.name,
          price: form.price,
          description: form.description.trim() || null,
          category: form.category,
          fiscalTaxLabel: form.fiscalTaxLabel,
        });
        if (form.stock !== product.stock) await updateProductStock(product.id, Number(form.stock));
      }
      onSaved();
    } catch (e) {
      setError(adminErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleFile(file?: File) {
    if (!product || !file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Dozvoljene su JPEG, PNG i WebP slike.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const image = await uploadProductImage(product.id, file, product.name, images.length);
      setImages((current) => [...current, image]);
    } catch (e) {
      setError(adminErrorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100]">
      <button type="button" className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-label="Zatvori editor" />
      <aside className="absolute inset-y-0 right-0 w-full max-w-[720px] overflow-y-auto border-l border-white/10 bg-[#0c1115] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0c1115]/95 px-5 py-4 backdrop-blur-xl sm:px-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-brand-500">{product ? `PROIZVOD #${product.id}` : "NOVI PROIZVOD"}</p>
            <h2 className="mt-1 text-xl font-black text-white">{product ? "Izmeni proizvod" : "Dodaj proizvod"}</h2>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/60 hover:border-brand-500 hover:text-brand-500"><X size={18} /></button>
        </div>

        {loading ? <AdminLoading /> : (
          <form onSubmit={submit} className="space-y-6 p-5 sm:p-7">
            {error ? <AdminError message={error} /> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Naziv proizvoda" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required className="sm:col-span-2" />
              <AdminField label="SKU" value={form.sku} onChange={(value) => setForm({ ...form, sku: value })} required />
              <AdminField label="Cena (RSD)" value={form.price} onChange={(value) => setForm({ ...form, price: value })} required placeholder="450.00" />
              <AdminField label="Kategorija" value={form.category} onChange={(value) => setForm({ ...form, category: value })} required list="admin-categories" />
              <AdminField label="Lager" type="number" value={String(form.stock)} onChange={(value) => setForm({ ...form, stock: Math.max(0, Number(value || 0)) })} required />
              <AdminField label="Fiskalna poreska oznaka" value={form.fiscalTaxLabel} onChange={(value) => setForm({ ...form, fiscalTaxLabel: value })} required />
            </div>
            <datalist id="admin-categories">{categories.map((category) => <option key={category} value={category} />)}</datalist>

            <label className="block">
              <span className="mb-2 block text-xs font-bold text-white/65">Opis</span>
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={6} className="w-full rounded-xl border border-white/10 bg-[#11181d] px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-white/25 focus:border-brand-500" placeholder="Opis proizvoda..." />
            </label>

            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-white">Fotografije</p>
                  <p className="mt-1 text-xs text-white/38">Backend već podržava više slika po proizvodu i čuva ih kroz storage provider.</p>
                </div>
                {product ? (
                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 text-xs font-black text-brand-400 hover:bg-brand-500/15">
                    <ImagePlus size={15} /> {uploading ? "Upload..." : "Dodaj sliku"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} onChange={(e) => handleFile(e.target.files?.[0])} />
                  </label>
                ) : null}
              </div>
              {!product ? <p className="mt-4 rounded-xl border border-amber-500/15 bg-amber-500/8 px-4 py-3 text-xs leading-5 text-amber-200/75">Prvo sačuvaj novi proizvod. Posle toga će se otvoriti upload njegovih fotografija.</p> : null}
              {product && images.length > 0 ? (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {images.map((image) => (
                    <div key={image.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-white">
                      <img src={image.imageUrl} alt={image.altText || product.name} className="aspect-square w-full object-contain" />
                      <button type="button" onClick={async () => { await deleteProductImage(product.id, image.id); setImages((current) => current.filter((item) => item.id !== image.id)); }} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-black/70 text-white opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100" aria-label="Obriši sliku"><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-brand-500/15 bg-brand-500/[0.055] p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-brand-400">Varijante / arome</p>
              <p className="mt-2 text-xs leading-5 text-white/48">Tvoj trenutni backend proizvod ima jedan SKU, jednu cenu i jedan lager. Zato admin ne prikazuje lažne arome/veličine. Prave varijante mogu da se uključe tek kada backend dobije poseban model `product_variants` i checkout počne da prima `variantId`.</p>
            </div>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-5">
              <button type="button" onClick={onClose} className="h-11 rounded-xl border border-white/10 px-5 text-sm font-bold text-white/60 hover:border-white/25 hover:text-white">Otkaži</button>
              <button type="submit" disabled={saving} className="h-11 rounded-xl bg-brand-500 px-6 text-sm font-black text-white hover:bg-brand-600 disabled:opacity-50">{saving ? "Čuvanje..." : "Sačuvaj proizvod"}</button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}

function AdminField({ label, value, onChange, type = "text", required = false, placeholder, list, className = "" }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; placeholder?: string; list?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-xs font-bold text-white/65">{label}{required ? <span className="text-brand-500"> *</span> : null}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} placeholder={placeholder} list={list} className="h-11 w-full rounded-xl border border-white/10 bg-[#11181d] px-4 text-sm text-white outline-none placeholder:text-white/25 focus:border-brand-500" />
    </label>
  );
}

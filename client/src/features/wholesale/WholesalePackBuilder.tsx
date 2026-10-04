import { useState } from "react";
import type { ShopProduct } from "@/features/products/products.data";
import { variantLabel } from "@/features/products/products.data";
import { useCartStore } from "@/features/cart/cart.store";
import { formatPrice } from "@/utils/formatPrice";

export function WholesalePackBuilder({ product }: { product: ShopProduct }) {
  const rule = product.wholesale;
  const [mode, setMode] = useState<"fixed" | "mixed">(rule?.mode === "mixed" ? "mixed" : "fixed");
  const [selected, setSelected] = useState("base");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [packCount, setPackCount] = useState(1);
  const [adding, setAdding] = useState(false);
  const addPack = useCartStore(s => s.addPack);
  const cart = useCartStore(s => s.items);
  if (!rule?.enabled) return <p className="mt-6 rounded-xl border border-brand-500/30 p-4 text-sm">Ovaj proizvod trenutno nema veleprodajno pakovanje. Kontaktirajte nas za ponudu.</p>;
  const options = [
    { id: null as number | null, label: `${product.name} · osnovni proizvod`, stock: product.baseStock, price: product.basePrice },
    ...product.variants.map(v => ({ id: v.id as number | null, label: variantLabel(v), stock: v.stock, price: v.price })),
  ].filter(v => rule.allowedVariantIds.includes(v.id));
  const chosen = options.find(o => (o.id === null ? "base" : String(o.id)) === selected) ?? options[0];
  const composition = mode === "fixed" ? chosen ? [{ ...chosen, quantity: rule.packSize }] : []
    : options.map(o => ({ ...o, quantity: counts[o.id === null ? "base" : String(o.id)] ?? 0 })).filter(o => o.quantity > 0);
  const filled = composition.reduce((sum, o) => sum + o.quantity, 0);
  const total = composition.reduce((sum, o) => sum + o.price * o.quantity * packCount, 0);
  const stockProblem = composition.some(o => {
    const inCart = cart.filter(l => l.productId === product.id && l.variantId === o.id).reduce((sum, l) => sum + l.quantity, 0);
    return inCart + o.quantity * packCount > o.stock || inCart + o.quantity * packCount > 1000;
  });
  const inputClass = "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--text)]";
  return <section className="mt-6 space-y-4 rounded-xl border border-brand-500/35 bg-brand-500/5 p-4">
    <div><h2 className="font-bold text-brand-500">Veleprodajno pakovanje</h2><p className="text-sm">{rule.packSize} komada u jednom paketu · cene po komadu</p></div>
    {rule.mode === "both" && <label className="block text-sm">Tip paketa<select className={inputClass} value={mode} onChange={e => setMode(e.target.value as "fixed" | "mixed")}><option value="fixed">Fiksni — jedna varijanta</option><option value="mixed">Mešoviti — sastavite paket</option></select></label>}
    {mode === "fixed" ? <label className="block text-sm">Varijanta<select className={inputClass} value={chosen?.id === null ? "base" : String(chosen?.id ?? "")} onChange={e => setSelected(e.target.value)}>{options.map(o => <option key={o.id ?? "base"} value={o.id ?? "base"}>{o.label} · {formatPrice(o.price)} · lager {o.stock}</option>)}</select></label>
      : <div className="space-y-3"><p className="text-sm font-bold" aria-live="polite">Popunjenost jednog paketa: {filled} / {rule.packSize}</p>{options.map(o => { const key = o.id === null ? "base" : String(o.id); return <label key={key} className="flex items-center justify-between gap-3 text-sm"><span>{o.label}<small className="block">{formatPrice(o.price)} / kom · lager {o.stock}</small></span><input aria-label={`Komada po paketu: ${o.label}`} type="number" min={0} max={rule.packSize} step={1} value={counts[key] ?? 0} onChange={e => setCounts(c => ({ ...c, [key]: Math.max(0, Math.min(rule.packSize, Math.trunc(Number(e.target.value) || 0))) }))} className={`${inputClass} max-w-20`} /></label>; })}</div>}
    <label className="block text-sm">Broj identičnih paketa<input className={inputClass} type="number" min={1} max={1000} step={1} value={packCount} onChange={e => setPackCount(Math.max(1, Math.min(1000, Math.trunc(Number(e.target.value) || 1))))} /></label>
    <p className="font-bold">Ukupno: {formatPrice(total)} · {filled * packCount} komada</p>
    {stockProblem && <p role="alert" className="text-sm text-rose-500">Nema dovoljno lagera za ovaj broj paketa, uključujući količinu već u korpi.</p>}
    <button type="button" disabled={adding || stockProblem || filled !== rule.packSize} className="w-full rounded-lg bg-brand-500 px-4 py-3 font-bold text-white disabled:opacity-40" onClick={async () => {
      setAdding(true);
      try { await addPack(product.id, mode, rule.packSize, composition.map(o => ({ variantId: o.id, quantity: o.quantity })), packCount); }
      finally { setAdding(false); }
    }}>{adding ? "Dodavanje…" : "Dodaj pakete u korpu"}</button>
  </section>;
}

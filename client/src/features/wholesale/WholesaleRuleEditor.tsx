import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { authErrorMessage } from "@/features/auth/auth.service";
import type { WholesaleRule } from "./wholesale.types";

type Variant = { id: number; sku: string; aroma: string | null; size: string | null; packageLabel: string | null; isActive?: boolean };
export function WholesaleRuleEditor({ productId, variants }: { productId: number; variants: Variant[] }) {
  const [rule, setRule] = useState<WholesaleRule>({ productId, enabled: false, unitPrice: "", packSize: 12, mode: "both", allowedVariantIds: [null], variantPrices: {} });
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const [error, setError] = useState(""), [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api.get<{ rule: WholesaleRule | null }>(`/admin/b2b/products/${productId}`, { signal: controller.signal })
      .then(({ data }) => { if (data.rule && !controller.signal.aborted) {
        const allowed = [null, ...variants.filter(v => v.isActive !== false).map(v => v.id)];
        setRule({ ...data.rule, allowedVariantIds: data.rule.allowedVariantIds.filter(id => allowed.includes(id)),
          variantPrices: Object.fromEntries(Object.entries(data.rule.variantPrices).filter(([id]) => allowed.includes(Number(id)))) });
      } })
      .catch(e => { if (!controller.signal.aborted) setError(authErrorMessage(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [productId]);
  const variantIds = variants.filter(v => v.isActive !== false).map(v => v.id).join(",");
  useEffect(() => {
    const allowed: Array<number | null> = [null, ...variantIds.split(",").filter(Boolean).map(Number)];
    setRule(current => {
      const ids = current.allowedVariantIds.filter(id => allowed.includes(id));
      const prices = Object.fromEntries(Object.entries(current.variantPrices).filter(([id]) => allowed.includes(Number(id))));
      return ids.length === current.allowedVariantIds.length && Object.keys(prices).length === Object.keys(current.variantPrices).length
        ? current : { ...current, allowedVariantIds: ids, variantPrices: prices };
    });
  }, [variantIds]);
  const options = [{ id: null as number | null, label: "Osnovni proizvod" }, ...variants.filter(v => v.isActive !== false).map(v => ({ id: v.id as number | null, label: [v.aroma, v.size, v.packageLabel].filter(Boolean).join(" · ") || v.sku }))];
  const cls = "w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-[var(--admin-text)]";
  if (loading) return <p role="status">Učitavanje veleprodajnih pravila…</p>;
  return <section className="space-y-4 rounded-xl border border-brand-500/30 p-4 text-sm text-[var(--admin-text)]">
    <h3 className="font-black text-brand-500">Veleprodaja — B2B</h3>
    <p className="text-[var(--admin-muted)]">B2B cene su konačne cene po komadu u RSD. Maloprodajni popust se ne dodaje. Pravila sačuvajte posebnim dugmetom ispod.</p>
    <label className="flex gap-2"><input type="checkbox" checked={rule.enabled} onChange={e => setRule(r => ({ ...r, enabled: e.target.checked }))} />Omogući B2B prodaju</label>
    <div className="grid gap-3 sm:grid-cols-3">
      <label>Cena po komadu<input type="text" inputMode="decimal" value={rule.unitPrice} onChange={e => setRule(r => ({ ...r, unitPrice: e.target.value.replace(",", ".") }))} className={cls} placeholder="300.00" /></label>
      <label>Komada po paketu<input type="number" min={1} max={1000} step={1} value={rule.packSize} onChange={e => setRule(r => ({ ...r, packSize: Number(e.target.value) }))} className={cls} /></label>
      <label>Tip paketa<select className={cls} value={rule.mode} onChange={e => setRule(r => ({ ...r, mode: e.target.value as WholesaleRule["mode"] }))}><option value="fixed">Samo fiksni</option><option value="mixed">Samo mešoviti</option><option value="both">Oba tipa</option></select></label>
    </div>
    <p className="font-bold">Dozvoljeni sadržaj paketa</p>
    {options.map(o => <div key={o.id ?? "base"} className="flex flex-wrap items-center gap-3"><label className="flex flex-1 items-center gap-2"><input type="checkbox" checked={rule.allowedVariantIds.includes(o.id)} onChange={e => setRule(r => {
      const variantPrices = { ...r.variantPrices };
      if (!e.target.checked && o.id !== null) delete variantPrices[String(o.id)];
      return { ...r, variantPrices, allowedVariantIds: e.target.checked ? [...r.allowedVariantIds, o.id] : r.allowedVariantIds.filter(id => id !== o.id) };
    })} />{o.label}</label>{o.id !== null && rule.allowedVariantIds.includes(o.id) && <input aria-label={`Posebna B2B cena: ${o.label}`} className={`${cls} max-w-44`} inputMode="decimal" placeholder="Nasledi osnovnu cenu" value={rule.variantPrices[String(o.id)] ?? ""} onChange={e => setRule(r => { const prices = { ...r.variantPrices }; const value = e.target.value.replace(",", "."); if (value) prices[String(o.id)] = value; else delete prices[String(o.id)]; return { ...r, variantPrices: prices }; })} />}</div>)}
    {error && <p role="alert" className="text-rose-500">{error}</p>}{message && <p role="status" className="text-brand-500">{message}</p>}
    <button type="button" disabled={saving} className="rounded-lg bg-brand-500 px-4 py-2 font-bold text-white disabled:opacity-50" onClick={async () => {
      setSaving(true); setError(""); setMessage("");
      try { const { productId: _id, ...input } = rule; await api.put(`/admin/b2b/products/${productId}`, input); setMessage("B2B pravila su sačuvana."); }
      catch (e) { setError(authErrorMessage(e)); } finally { setSaving(false); }
    }}>{saving ? "Čuvanje…" : "Sačuvaj B2B pravila"}</button>
  </section>;
}

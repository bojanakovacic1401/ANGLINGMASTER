import type { WholesaleOrderSnapshot } from "./wholesale.types";
export function WholesaleOrderDetails({ value }: { value?: WholesaleOrderSnapshot | null }) {
  if (!value) return null;
  return <section className="my-4 rounded-xl border border-brand-500/30 p-4 text-sm">
    <p className="font-bold text-brand-500">B2B · {value.company.companyName}</p>
    <p>PIB: {value.company.pib} · Matični broj: {value.company.registrationNumber}</p>
    <p>{value.company.address}, {value.company.postalCode} {value.company.city}</p>
    {value.packs.map(p => <div key={p.id} className="mt-3">
      <strong>{p.count} × {p.mode === "mixed" ? "Mešoviti" : "Fiksni"} paket · {p.size} kom/paket</strong>
      <ul className="mt-1">{p.contents.map(c => <li key={c.sku}>{c.quantity} × {c.productName} · SKU {c.sku} ({c.quantity / p.count} kom po paketu)</li>)}</ul>
    </div>)}
  </section>;
}

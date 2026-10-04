import type { ResolvedCartLine } from "@/features/cart/useCartProducts";
import { useCartStore } from "@/features/cart/cart.store";
import { variantLabel } from "@/features/products/products.data";
import { formatPrice } from "@/utils/formatPrice";
export function WholesaleCartPacks({ lines }: { lines: ResolvedCartLine[] }) {
  const adjustPackCount = useCartStore(s => s.adjustPackCount);
  const removePack = useCartStore(s => s.removePack);
  const ids = [...new Set(lines.flatMap(l => l.pack ? [l.pack.id] : []))];
  return <>{ids.map(id => {
    const group = lines.filter(l => l.pack?.id === id), first = group[0], pack = first.pack!;
    const canIncrease = group.every(l => {
      const allQty = lines.filter(x => x.productId === l.productId && x.variantId === l.variantId).reduce((sum, x) => sum + x.quantity, 0);
      return allQty + l.quantity / pack.count <= Math.min(l.availableStock, 1000);
    });
    return <article key={id} className="space-y-3 border-b border-[var(--border)] py-5 text-sm">
      <strong>{first.product.name} · {pack.mode === "mixed" ? "Mešoviti" : "Fiksni"} paket ({pack.size} kom)</strong>
      <ul>{group.map(l => <li key={l.variantId ?? "base"}>{l.quantity} × {l.variant ? variantLabel(l.variant) : "Osnovni proizvod"} · {formatPrice(l.unitPrice)} / kom ({l.quantity / pack.count} kom/paket)</li>)}</ul>
      <div className="flex flex-wrap items-center gap-3"><span>Paketa:</span><button type="button" aria-label="Smanji broj paketa" disabled={pack.count <= 1} onClick={() => adjustPackCount(id, -1)} className="rounded border px-3 py-1 disabled:opacity-40">−</button><strong>{pack.count}</strong><button type="button" aria-label="Povećaj broj paketa" disabled={!canIncrease} onClick={() => adjustPackCount(id, 1)} className="rounded border px-3 py-1 disabled:opacity-40">+</button><strong className="ml-auto text-brand-500">{formatPrice(group.reduce((sum, l) => sum + l.lineTotal, 0))}</strong><button type="button" onClick={() => removePack(id)} className="text-rose-500">Ukloni paket</button></div>
    </article>;
  })}</>;
}

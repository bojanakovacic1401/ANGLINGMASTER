import { Minus, Plus, X } from "lucide-react";
import type { ShopProduct, ShopProductVariant } from "@/features/products/products.data";
import { productNameForVariant, variantLabel } from "@/features/products/products.data";
import { formatPrice } from "@/utils/formatPrice";
import { useTheme } from "@/hooks/useTheme";

type Props = {
  product: ShopProduct;
  variant: ShopProductVariant | null;
  quantity: number;
  unitPrice: number;
  availableStock: number;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
};

export function CartItemRow({ product, variant, quantity, unitPrice, availableStock, onQuantityChange, onRemove }: Props) {
  const { theme } = useTheme();
  const cover = theme === "dark"
    ? product.coverDark ?? product.coverLight ?? product.images[0] ?? product.image
    : product.coverLight ?? product.image ?? product.images[0] ?? product.coverDark;
  const maxQuantity = Math.max(1, availableStock);

  return (
    <article className="cart-line-item">
      <div className="cart-product-thumb product-image-placeholder">
        {cover ? <img src={cover} alt="" className="relative z-[2] h-full w-full object-cover object-center" /> : <span className="cart-product-thumb-label">AM</span>}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-5 text-[var(--text)] sm:text-[15px]">{productNameForVariant(product.name, variant)}</p>
        {variant ? <p className="mt-1 text-xs font-semibold text-brand-500">{variantLabel(variant)}</p> : null}
        <p className="mt-1 text-xs text-[var(--text-muted)]">SKU: {variant?.sku ?? product.sku} · {availableStock} kom na stanju</p>
      </div>

      <div className="cart-quantity-control">
        <button type="button" onClick={() => onQuantityChange(Math.max(1, quantity - 1))} aria-label="Smanji količinu"><Minus size={15} /></button>
        <span>{quantity}</span>
        <button type="button" disabled={quantity >= maxQuantity} onClick={() => onQuantityChange(Math.min(maxQuantity, quantity + 1))} aria-label="Povećaj količinu"><Plus size={15} /></button>
      </div>

      <span className="hidden text-sm text-[var(--text-muted)] xl:block">{formatPrice(unitPrice)}</span>
      <strong className="min-w-[92px] text-right text-sm font-black text-brand-500">{formatPrice(unitPrice * quantity)}</strong>

      <button type="button" onClick={onRemove} className="cart-remove-button" aria-label={`Ukloni ${product.name}`}><X size={16} /></button>
    </article>
  );
}

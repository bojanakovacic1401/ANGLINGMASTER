import { Minus, Plus, X } from "lucide-react";
import type { ShopProduct } from "@/features/products/products.data";
import { formatPrice } from "@/utils/formatPrice";

type Props = {
  product: ShopProduct;
  quantity: number;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
};

export function CartItemRow({ product, quantity, onQuantityChange, onRemove }: Props) {
  const cover = product.images[0] ?? product.image;
  const maxQuantity = Math.max(1, product.stock);

  return (
    <article className="cart-line-item">
      <div className="cart-product-thumb product-image-placeholder">
        {cover ? <img src={cover} alt="" className="relative z-[2] h-full w-full object-contain p-1.5" /> : <span className="cart-product-thumb-label">AM</span>}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-5 text-[var(--text)] sm:text-[15px]">{product.name}</p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">SKU: {product.sku} · {product.stock} kom na stanju</p>
      </div>

      <div className="cart-quantity-control">
        <button type="button" onClick={() => onQuantityChange(Math.max(1, quantity - 1))} aria-label="Smanji količinu"><Minus size={15} /></button>
        <span>{quantity}</span>
        <button type="button" disabled={quantity >= maxQuantity} onClick={() => onQuantityChange(Math.min(maxQuantity, quantity + 1))} aria-label="Povećaj količinu"><Plus size={15} /></button>
      </div>

      <span className="hidden text-sm text-[var(--text-muted)] xl:block">{formatPrice(product.price)}</span>
      <strong className="min-w-[92px] text-right text-sm font-black text-brand-500">{formatPrice(product.price * quantity)}</strong>

      <button type="button" onClick={onRemove} className="cart-remove-button" aria-label={`Ukloni ${product.name}`}><X size={16} /></button>
    </article>
  );
}

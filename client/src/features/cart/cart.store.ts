import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = {
  productId: number;
  variantId: number | null;
  quantity: number;
};

type CartState = {
  items: CartLine[];
  setQuantity: (productId: number, variantId: number | null, quantity: number) => void;
  addItem: (productId: number, variantId?: number | null, quantity?: number) => void;
  removeItem: (productId: number, variantId?: number | null) => void;
  clearCart: () => void;
};

function sameLine(item: CartLine, productId: number, variantId: number | null) {
  return item.productId === productId && (item.variantId ?? null) === variantId;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      setQuantity: (productId, variantId, quantity) =>
        set((state) => ({
          items: state.items.map((item) =>
            sameLine(item, productId, variantId)
              ? { ...item, quantity: Math.max(1, Math.floor(quantity)) }
              : item,
          ),
        })),
      addItem: (productId, variantId = null, quantity = 1) => {
        if (!Number.isInteger(productId) || productId <= 0) return;
        const normalizedVariantId = variantId == null ? null : Math.floor(variantId);
        const nextQuantity = Math.max(1, Math.floor(quantity));
        const existing = get().items.find((item) => sameLine(item, productId, normalizedVariantId));
        if (existing) {
          get().setQuantity(productId, normalizedVariantId, existing.quantity + nextQuantity);
          return;
        }
        set((state) => ({
          items: [...state.items, { productId, variantId: normalizedVariantId, quantity: nextQuantity }],
        }));
      },
      removeItem: (productId, variantId = null) =>
        set((state) => ({ items: state.items.filter((item) => !sameLine(item, productId, variantId)) })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "angling-master-cart",
      version: 4,
      migrate: () => ({ items: [] }),
    },
  ),
);

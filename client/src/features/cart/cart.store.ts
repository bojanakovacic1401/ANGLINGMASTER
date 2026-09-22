import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = {
  productId: number;
  variantId: number | null;
  quantity: number;
};

export type CartAddedNotification = {
  id: number;
  quantity: number;
};

type CartState = {
  items: CartLine[];
  addedNotification: CartAddedNotification | null;
  setQuantity: (productId: number, variantId: number | null, quantity: number) => void;
  addItem: (productId: number, variantId?: number | null, quantity?: number) => void;
  removeItem: (productId: number, variantId?: number | null) => void;
  clearCart: () => void;
  dismissAddedNotification: () => void;
};

let notificationSequence = 0;

function sameLine(item: CartLine, productId: number, variantId: number | null) {
  return item.productId === productId && (item.variantId ?? null) === variantId;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addedNotification: null,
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

        set((state) => {
          const existing = state.items.find((item) => sameLine(item, productId, normalizedVariantId));
          const items = existing
            ? state.items.map((item) =>
                sameLine(item, productId, normalizedVariantId)
                  ? { ...item, quantity: item.quantity + nextQuantity }
                  : item,
              )
            : [...state.items, { productId, variantId: normalizedVariantId, quantity: nextQuantity }];

          return {
            items,
            addedNotification: { id: ++notificationSequence, quantity: nextQuantity },
          };
        });
      },
      removeItem: (productId, variantId = null) =>
        set((state) => ({ items: state.items.filter((item) => !sameLine(item, productId, variantId)) })),
      clearCart: () => set({ items: [] }),
      dismissAddedNotification: () => set({ addedNotification: null }),
    }),
    {
      name: "angling-master-cart",
      version: 4,
      partialize: (state) => ({ items: state.items }),
      migrate: () => ({ items: [] }),
    },
  ),
);

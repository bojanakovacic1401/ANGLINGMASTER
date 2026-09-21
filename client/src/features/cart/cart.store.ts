import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = {
  productId: number;
  quantity: number;
};

type CartState = {
  items: CartLine[];
  setQuantity: (productId: number, quantity: number) => void;
  addItem: (productId: number, quantity?: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      setQuantity: (productId, quantity) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.productId === productId
              ? { ...item, quantity: Math.max(1, Math.floor(quantity)) }
              : item,
          ),
        })),
      addItem: (productId, quantity = 1) => {
        if (!Number.isInteger(productId) || productId <= 0) return;
        const nextQuantity = Math.max(1, Math.floor(quantity));
        const existing = get().items.find((item) => item.productId === productId);
        if (existing) {
          get().setQuantity(productId, existing.quantity + nextQuantity);
          return;
        }
        set((state) => ({
          items: [...state.items, { productId, quantity: nextQuantity }],
        }));
      },
      removeItem: (productId) =>
        set((state) => ({ items: state.items.filter((item) => item.productId !== productId) })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "angling-master-cart",
      version: 3,
      migrate: () => ({ items: [] }),
    },
  ),
);

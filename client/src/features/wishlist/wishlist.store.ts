import { create } from "zustand";
import { persist } from "zustand/middleware";

type WishlistState = {
  productIds: number[];
  toggle: (productId: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
};

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set) => ({
      productIds: [],
      toggle: (productId) =>
        set((state) => ({
          productIds: state.productIds.includes(productId)
            ? state.productIds.filter((id) => id !== productId)
            : [...state.productIds, productId],
        })),
      remove: (productId) => set((state) => ({ productIds: state.productIds.filter((id) => id !== productId) })),
      clear: () => set({ productIds: [] }),
    }),
    {
      name: "angling-master-wishlist",
      version: 2,
      migrate: () => ({ productIds: [] }),
    },
  ),
);

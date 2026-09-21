import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CheckoutShipping = "courier" | "pickup";
export type CheckoutPayment = "card" | "cash";

export type CheckoutForm = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  shippingMethod: CheckoutShipping;
  paymentMethod: CheckoutPayment;
  termsAccepted: boolean;
};

type CheckoutState = CheckoutForm & {
  update: (patch: Partial<CheckoutForm>) => void;
  reset: () => void;
};

const initial: CheckoutForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
  shippingMethod: "courier",
  paymentMethod: "card",
  termsAccepted: false,
};

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set) => ({
      ...initial,
      update: (patch) => set(patch),
      reset: () => set(initial),
    }),
    { name: "angling-master-checkout" },
  ),
);

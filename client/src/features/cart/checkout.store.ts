import { create } from "zustand";

export type CheckoutShipping = "courier";
export type CheckoutPayment = "cash";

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
  paymentMethod: "cash",
  termsAccepted: false,
};

export const useCheckoutStore = create<CheckoutState>()((set) => ({
  ...initial,
  update: (patch) => set(patch),
  reset: () => set(initial),
}));

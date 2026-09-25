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

type CheckoutIdentity = Pick<CheckoutForm, "firstName" | "lastName" | "email">;

type CheckoutState = CheckoutForm & {
  /** null is the guest scope; scopeReady distinguishes it from an unbound store. */
  accountId: number | null;
  scopeReady: boolean;
  bindAccount: (accountId: number | null, identity?: CheckoutIdentity) => void;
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
  accountId: null,
  scopeReady: false,
  bindAccount: (accountId, identity) => set((state) => {
    const scopeChanged = !state.scopeReady || state.accountId !== accountId;
    if (scopeChanged) {
      return {
        ...initial,
        accountId,
        scopeReady: true,
        ...(identity ?? {}),
      };
    }

    // On a fresh visit after reset, restore only the authenticated identity.
    // User-entered delivery fields stay untouched while the same account owns
    // the form, but can never cross from one account to another.
    if (identity && !state.firstName && !state.lastName && !state.email) {
      return { ...identity };
    }
    return {};
  }),
  update: (patch) => set(patch),
  reset: () => set((state) => ({
    ...initial,
    accountId: state.accountId,
    scopeReady: state.scopeReady,
  })),
}));

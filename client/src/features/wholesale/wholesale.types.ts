export type WholesalePack = { id: string; mode: "fixed" | "mixed"; size: number; count: number };
export type WholesaleRule = {
  productId: number; enabled: boolean; unitPrice: string; packSize: number;
  mode: "fixed" | "mixed" | "both"; allowedVariantIds: Array<number | null>; variantPrices: Record<string, string>;
};
export type WholesaleAccount = {
  userId: number; companyName: string; pib: string; registrationNumber: string;
  address: string; city: string; postalCode: string; phone: string; shippingCost: string; active: boolean;
};
export type WholesaleOrderSnapshot = { company: WholesaleAccount; packs: Array<WholesalePack & {
  productId: number; contents: Array<{ variantId: number | null; quantity: number; sku: string; productName: string; unitPrice: string }>;
}> };

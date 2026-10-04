import axios, { type AxiosInstance } from "axios";
import { api } from "@/services/api";

import type { CartLine } from "./cart.store";
import type { WholesaleOrderSnapshot } from "@/features/wholesale/wholesale.types";

export type CheckoutPayload = {
  items: CartLine[];
  paymentMethod: "cash";
  shippingMethod: "store" | "delivery";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine?: string | null;
  city?: string | null;
  postalCode?: string | null;
  countryCode: "RS";
  termsAccepted: true;
};

export type OrderRecord = {
  wholesale?: WholesaleOrderSnapshot | null;
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string | null;
  city: string | null;
  postalCode: string | null;
  countryCode: string;
  subtotal: string;
  shippingCost: string;
  totalAmount: string;
  currency: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  shippingMethod: "store" | "delivery";
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type OrderItemRecord = {
  id: number;
  orderId: number;
  productId: number;
  variantId: number | null;
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: string;
  fiscalTaxLabel: string;
};

export type CreatedOrder = { order: OrderRecord; items: OrderItemRecord[] };

export async function createOrder(payload: CheckoutPayload, idempotencyKey: string, client: AxiosInstance = api) {
  const { data } = await client.post<CreatedOrder>("/orders", payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return data;
}

export type UserOrderSummary = { total: number; active: number; delivered: number };

export async function getMyOrders(page = 1, pageSize = 30, signal?: AbortSignal, client: AxiosInstance = api) {
  const { data } = await client.get<{ orders: OrderRecord[]; page: number; pageSize: number; summary?: UserOrderSummary; accountId?: number }>("/orders/my", {
    params: { page, pageSize },
    signal,
  });
  return data;
}

export async function getOrder(orderId: number) {
  const { data } = await api.get<CreatedOrder>(`/orders/${orderId}`);
  return data;
}

export function checkoutErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) {
      if (message.includes("Too many active cash-on-delivery orders")) {
        return "Već imaš maksimalan broj aktivnih porudžbina pouzećem. Završi ili otkaži neku postojeću porudžbinu pa pokušaj ponovo.";
      }
      return message;
    }
    if (error.response?.status === 401) return "Sesija nije važeća. Osveži stranicu i pokušaj ponovo.";
    if (error.response?.status === 409) return "Stanje proizvoda se promenilo. Osveži korpu i pokušaj ponovo.";
    if (!error.response) return "Nije moguće povezati se sa serverom.";
  }
  return error instanceof Error ? error.message : "Porudžbina trenutno ne može da se kreira. Pokušaj ponovo.";
}

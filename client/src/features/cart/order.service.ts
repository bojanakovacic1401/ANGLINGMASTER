import axios from "axios";
import { api } from "@/services/api";

export type CheckoutPayload = {
  items: Array<{ productId: number; variantId?: number | null; quantity: number }>;
  paymentMethod: "cash" | "card";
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
  paymentMethod: "cash" | "card";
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

export type PaymentView = {
  paymentId: number;
  orderId: number;
  provider: string;
  providerPaymentId: string | null;
  providerOrderReference: string | null;
  amount: string;
  currency: string;
  status: string;
  failureReason: string | null;
  paidAt: string | null;
};

export type PaymentCheckoutInstruction =
  | { type: "redirect"; url: string }
  | { type: "form_post"; action: string; fields: Record<string, string> };

export async function createOrder(payload: CheckoutPayload, idempotencyKey: string) {
  const { data } = await api.post<CreatedOrder>("/orders", payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return data;
}

export async function startCardPayment(orderId: number, idempotencyKey: string) {
  const { data } = await api.post<{ payment: PaymentView; checkout: PaymentCheckoutInstruction | null }>(
    `/payments/orders/${orderId}/checkout`,
    {},
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return data;
}

export async function getPaymentForOrder(orderId: number) {
  const { data } = await api.get<{ payment: PaymentView | null }>(`/payments/orders/${orderId}`);
  return data.payment;
}

export async function getMyOrders(page = 1, pageSize = 30) {
  const { data } = await api.get<{ orders: OrderRecord[]; page: number; pageSize: number }>("/orders/my", {
    params: { page, pageSize },
  });
  return data;
}

export async function getOrder(orderId: number) {
  const { data } = await api.get<CreatedOrder>(`/orders/${orderId}`);
  return data;
}

export function submitPaymentInstruction(instruction: PaymentCheckoutInstruction) {
  if (instruction.type === "redirect") {
    window.location.assign(instruction.url);
    return;
  }

  const form = document.createElement("form");
  form.method = "POST";
  form.action = instruction.action;
  form.style.display = "none";
  Object.entries(instruction.fields).forEach(([name, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

export function checkoutErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;
    if (error.response?.status === 401) return "Prijavi se pre poručivanja.";
    if (error.response?.status === 409) return "Stanje proizvoda se promenilo. Osveži korpu i pokušaj ponovo.";
    if (!error.response) return "Nije moguće povezati se sa serverom.";
  }
  return "Porudžbina trenutno ne može da se kreira. Pokušaj ponovo.";
}

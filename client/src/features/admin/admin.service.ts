import axios from "axios";
import { api } from "@/services/api";
import { invalidateProductImagesCache } from "@/features/products/product.service";

export type AdminDashboardMetrics = {
  users: { total: number; active: number; admins: number; unverified: number };
  products: { total: number; active: number; inactive: number; outOfStock: number; lowStock: number };
  orders: { total: number; pending: number; processing: number; delivered: number; cancelled: number; createdToday: number; createdLast7Days: number };
  orderTrend: Array<{ date: string; orders: number; orderValue: string }>;
  money: { providerGrossCaptured: string; successfulRefunds: string; providerNetCaptured: string };
  operations: { pendingRefunds: number; failedEmails: number; failedFiscalJobs: number; shipmentExceptions: number; unresolvedPaymentReconciliations: number };
};

export type AdminProductVariant = {
  id: number;
  productId: number;
  sku: string;
  aroma: string | null;
  size: string | null;
  packageLabel: string | null;
  price: string;
  stock: number;
  isActive: boolean;
  sortOrder: number;
};

export type AdminProduct = {
  id: number;
  sku: string;
  name: string;
  price: string;
  discountPercent?: number;
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories?: string[];
  subcategories?: Array<{ category: string; name: string }>;
  variants?: AdminProductVariant[];
  fiscalTaxLabel: string | null;
  image: string | null;
  isFeatured: boolean;
  featuredSortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminUser = {
  id: number;
  name: string;
  lastname: string;
  username: string;
  email: string;
  role: "user" | "admin";
  isActive: boolean;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  createdAt: string;
};

import type { WholesaleOrderSnapshot } from "@/features/wholesale/wholesale.types";

export type AdminOrder = {
  wholesale?: WholesaleOrderSnapshot | null;
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  totalAmount: string;
  currency: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  shippingMethod: string;
  createdAt: string;
};


export type AdminOrderDetail = {
  order: {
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
    shippingMethod: string;
    carrier: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
    createdAt: string | null;
    updatedAt: string | null;
  };
  items: Array<{
    id: number;
    orderId: number;
    productId: number;
    variantId: number | null;
    sku: string;
    productName: string;
    quantity: number;
    unitPrice: string;
    fiscalTaxLabel: string;
  }>;
};

export type AdminStepUp = {
  password: string;
  code?: string;
  recoveryCode?: string;
};

export type AdminRefund = {
  refundId: number;
  paymentId: number;
  orderId: number;
  providerRefundId: string | null;
  operation: "return" | "void";
  executionMode: "automatic" | "manual";
  fiscalizationRequired: boolean;
  itemsAmount: string;
  shippingAmount: string;
  amount: string;
  currency: string;
  reason: string | null;
  buyerId: string | null;
  status: "pending" | "succeeded" | "failed";
  failureReason: string | null;
  manualConfirmedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    refundItemId: number;
    refundId: number;
    orderItemId: number;
    sku: string;
    productName: string;
    quantity: number;
    unitPrice: string;
    fiscalTaxLabel: string | null;
  }>;
};

export type AdminShipmentDetail = {
  shipment: {
    id: number;
    orderId: number;
    provider: string;
    providerShipmentId: string | null;
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
    cashOnDeliveryAmount: string;
    currency: string;
    status: string;
    isCurrent: boolean;
    lastEventAt: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    cancelledAt: string | null;
    createdAt: string | null;
    updatedAt: string | null;
  };
  events: Array<{
    id: number;
    shipmentId: number;
    idempotencyKey: string;
    status: string;
    description: string | null;
    location: string | null;
    occurredAt: string | null;
    createdAt: string | null;
  }>;
};

export type AdminShipment = {
  id: number;
  orderId: number;
  orderNumber: string;
  provider: string;
  carrier: string;
  trackingNumber: string;
  trackingUrl: string | null;
  status: string;
  isCurrent: boolean;
  createdAt: string;
};

export type AdminAuditLog = {
  id: number;
  actorUserId: number | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  ipAddress: string | null;
  createdAt: string;
};

export type ProductImageRecord = {
  id: number;
  productId: number;
  imageUrl: string;
  altText: string;
  sortOrder: number;
  displayTheme: "light" | "dark" | "shared" | "featured";
};

export type Paginated<T> = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
} & T;

export type ProductPayload = {
  sku: string;
  name: string;
  price: string;
  discountPercent?: number;
  description: string | null;
  shortDescription: string | null;
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories?: string[];
  subcategories?: Array<{ category: string; name: string }>;
  fiscalTaxLabel: string;
  isFeatured?: boolean;
  featuredSortOrder?: number;
};


export type ProductVariantPayload = {
  sku: string;
  aroma: string | null;
  size: string | null;
  packageLabel: string | null;
  price: string;
  stock: number;
  sortOrder?: number;
};

export type ProductVariantUpdatePayload = Partial<ProductVariantPayload> & {
  isActive?: boolean;
  expectedStock?: number;
};

export async function getAdminDashboard(signal?: AbortSignal) {
  const { data } = await api.get<{ metrics: AdminDashboardMetrics }>("/admin/dashboard", { signal });
  return data.metrics;
}

export async function getAdminProducts(
  params?: Record<string, string | number | boolean | undefined>,
  signal?: AbortSignal,
) {
  const { data } = await api.get<Paginated<{ products: AdminProduct[] }>>("/admin/products", { params, signal });
  return data;
}

export async function getAdminUsers(params?: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<Paginated<{ users: AdminUser[] }>>("/admin/users", { params });
  return data;
}

export async function getAdminOrders(params?: Record<string, string | number | boolean | undefined>, signal?: AbortSignal) {
  const { data } = await api.get<Paginated<{ orders: AdminOrder[] }>>("/admin/orders", { params, signal });
  return data;
}


export async function getAdminOrderDetail(id: number) {
  const { data } = await api.get<AdminOrderDetail>(`/orders/${id}`);
  return data;
}

export async function confirmAdminCod(id: number) {
  await api.patch(`/orders/admin/${id}/confirm-cod`);
}

export async function cancelAdminOrder(id: number, stepUp: AdminStepUp) {
  await api.patch(`/orders/admin/${id}/cancel`, stepUp);
}

export async function markAdminCashPaid(id: number) {
  await api.patch(`/orders/admin/${id}/cash-paid`, {});
}

export async function updateAdminOrderStatus(id: number, status: "processing" | "delivered") {
  await api.patch(`/orders/admin/${id}/status`, { status });
}

export async function getAdminOrderRefunds(orderId: number) {
  const { data } = await api.get<{ refunds: AdminRefund[] }>(`/refunds/orders/${orderId}`);
  return data.refunds;
}

export async function createAdminCashRefund(
  orderId: number,
  payload: {
    items: Array<{ orderItemId: number; quantity: number }>;
    refundShipping: boolean;
    reason?: string | null;
    buyerId: string;
  },
  stepUp: AdminStepUp,
) {
  const { data } = await api.post<{ refund: AdminRefund }>(
    `/refunds/admin/orders/${orderId}`,
    { ...payload, operation: "return", ...stepUp },
    { headers: { "Idempotency-Key": `admin-cash-refund-${crypto.randomUUID()}` } },
  );
  return data.refund;
}

export async function confirmAdminManualRefund(
  refundId: number,
  stepUp: AdminStepUp,
  providerRefundId?: string | null,
) {
  const { data } = await api.post<{ refund: AdminRefund }>(
    `/refunds/admin/${refundId}/confirm-manual`,
    { providerRefundId: providerRefundId || null, ...stepUp },
  );
  return data.refund;
}

export async function getAdminOrderShipments(orderId: number) {
  const { data } = await api.get<{ shipments: AdminShipmentDetail[] }>(`/shipping/orders/${orderId}`);
  return data.shipments;
}

export async function createAdminShipment(
  orderId: number,
  payload: { carrier: string; trackingNumber: string; trackingUrl?: string | null },
) {
  const { data } = await api.post<AdminShipmentDetail>(`/shipping/admin/orders/${orderId}/shipments`, payload, {
    headers: { "Idempotency-Key": `admin-shipment-${crypto.randomUUID()}` },
  });
  return data;
}

export async function updateAdminShipmentStatus(
  shipmentId: number,
  status: "in_transit" | "out_for_delivery" | "delivered" | "exception" | "returned" | "cancelled",
) {
  const { data } = await api.patch<AdminShipmentDetail>(`/shipping/admin/shipments/${shipmentId}/status`, { status }, {
    headers: { "Idempotency-Key": `admin-shipment-status-${crypto.randomUUID()}` },
  });
  return data;
}

export async function getAdminShipments(params?: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<Paginated<{ shipments: AdminShipment[] }>>("/admin/shipments", { params });
  return data;
}

export async function getAdminAuditLogs(params?: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<Paginated<{ auditLogs: AdminAuditLog[] }>>("/admin/audit-logs", { params });
  return data;
}

export async function getProductById(id: number) {
  const { data } = await api.get<{ product: AdminProduct & { description: string | null; shortDescription: string | null } }>(`/admin/products/${id}`);
  return data.product;
}

export async function createProduct(payload: ProductPayload) {
  const { data } = await api.post<{ product: AdminProduct }>("/products", payload);
  return data.product;
}

export async function updateProduct(id: number, payload: Partial<ProductPayload> & { expectedStock?: number }) {
  const { data } = await api.patch<{ product: AdminProduct }>(`/products/${id}`, payload);
  return data.product;
}

export async function updateProductStock(id: number, stock: number, expectedStock: number) {
  await api.patch(`/products/${id}/stock`, { stock, expectedStock });
}


export async function deleteProductPermanently(id: number) {
  await api.delete(`/products/${id}/permanent`);
}

export async function setProductActive(id: number, isActive: boolean) {
  await api.patch(`/admin/products/${id}/active`, { isActive });
}

export async function setProductCategories(productId: number, categories: string[]) {
  const { data } = await api.put<{ product: AdminProduct }>(`/products/${productId}/categories`, { categories });
  return data.product;
}

export async function createProductVariant(productId: number, payload: ProductVariantPayload) {
  const { data } = await api.post<{ variant: AdminProductVariant }>(`/products/${productId}/variants`, payload);
  return data.variant;
}

export async function updateProductVariant(productId: number, variantId: number, payload: ProductVariantUpdatePayload) {
  const { data } = await api.patch<{ product: AdminProduct }>(`/products/${productId}/variants/${variantId}`, payload);
  return data.product;
}

export async function deactivateProductVariant(productId: number, variantId: number) {
  await api.delete(`/products/${productId}/variants/${variantId}`);
}

export async function getProductSubcategories() {
  const { data } = await api.get<{ subcategories: Array<{ category: string; name: string }> }>("/products/subcategories");
  return data.subcategories;
}

export async function getProductImages(productId: number) {
  const { data } = await api.get<{ images: ProductImageRecord[] }>(`/admin/products/${productId}/images`);
  return data.images;
}

export async function uploadProductImage(
  productId: number,
  file: File,
  altText = "",
  sortOrder?: number,
  theme: "light" | "dark" | "shared" | "featured" = "shared",
  replaceImageId?: number,
) {
  const { data } = await api.post<{
    upload: { uploadUrl: string; fields: Record<string, string>; uploadToken: string };
  }>(`/products/${productId}/images/upload-intent`, {
    contentType: file.type,
    contentLength: file.size,
    ...(replaceImageId === undefined ? {} : { replaceImageId }),
  });

  if (data.upload.fields.__localRawUpload === "true") {
    await axios.post(data.upload.uploadUrl, file, {
      headers: { "Content-Type": file.type },
      withCredentials: true,
    });
  } else {
    const formData = new FormData();
    Object.entries(data.upload.fields).forEach(([key, value]) => formData.append(key, value));
    formData.append("file", file);

    await axios.post(data.upload.uploadUrl, formData, {
      withCredentials: false,
    });
  }

  const { data: finalized } = await api.post<{ image: ProductImageRecord }>(`/products/${productId}/images/finalize`, {
    uploadToken: data.upload.uploadToken,
    altText,
    theme,
    ...(sortOrder === undefined ? {} : { sortOrder }),
  });

  invalidateProductImagesCache(productId);
  return finalized.image;
}

export async function deleteProductImage(productId: number, imageId: number) {
  await api.delete(`/products/${productId}/images/${imageId}`);
  invalidateProductImagesCache(productId);
}

export function adminErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;
    if (error.response?.status === 401) return "Potrebna je prijava.";
    if (error.response?.status === 403) return "Ovaj nalog nema administratorska prava.";
    if (!error.response) return "Backend nije dostupan. Pokreni server i proveri VITE_API_BASE_URL.";
  }
  return "Došlo je do greške pri komunikaciji sa administracijom.";
}

import axios from "axios";
import { api } from "@/services/api";
import { invalidateProductImagesCache } from "@/features/products/product.service";

export type AdminDashboardMetrics = {
  users: { total: number; active: number; admins: number; unverified: number };
  products: { total: number; active: number; inactive: number; outOfStock: number; lowStock: number };
  orders: { total: number; pending: number; processing: number; createdToday: number; createdLast7Days: number };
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
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories?: string[];
  variants?: AdminProductVariant[];
  fiscalTaxLabel: string | null;
  image: string | null;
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

export type AdminOrder = {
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

export type AdminPayment = {
  id: number;
  orderId: number;
  orderNumber: string;
  provider: string;
  amount: string;
  currency: string;
  status: string;
  createdAt: string;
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
  description: string | null;
  stock: number;
  shippingWeightGrams: number;
  category: string;
  categories?: string[];
  fiscalTaxLabel: string;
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

export async function getAdminDashboard() {
  const { data } = await api.get<{ metrics: AdminDashboardMetrics }>("/admin/dashboard");
  return data.metrics;
}

export async function getAdminProducts(params?: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<Paginated<{ products: AdminProduct[] }>>("/admin/products", { params });
  return data;
}

export async function getAdminUsers(params?: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<Paginated<{ users: AdminUser[] }>>("/admin/users", { params });
  return data;
}

export async function getAdminOrders(params?: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<Paginated<{ orders: AdminOrder[] }>>("/admin/orders", { params });
  return data;
}

export async function getAdminPayments(params?: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<Paginated<{ payments: AdminPayment[] }>>("/admin/payments", { params });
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
  const { data } = await api.get<{ product: AdminProduct & { description: string | null } }>(`/products/${id}`);
  return data.product;
}

export async function createProduct(payload: ProductPayload) {
  const { data } = await api.post<{ product: AdminProduct }>("/products", payload);
  return data.product;
}

export async function updateProduct(id: number, payload: Partial<Omit<ProductPayload, "stock">>) {
  const { data } = await api.patch<{ product: AdminProduct }>(`/products/${id}`, payload);
  return data.product;
}

export async function updateProductStock(id: number, stock: number) {
  await api.patch(`/products/${id}/stock`, { stock });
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

export async function updateProductVariant(productId: number, variantId: number, payload: Partial<ProductVariantPayload> & { isActive?: boolean }) {
  const { data } = await api.patch<{ product: AdminProduct }>(`/products/${productId}/variants/${variantId}`, payload);
  return data.product;
}

export async function deactivateProductVariant(productId: number, variantId: number) {
  await api.delete(`/products/${productId}/variants/${variantId}`);
}

export async function getProductImages(productId: number) {
  const { data } = await api.get<{ images: ProductImageRecord[] }>(`/products/${productId}/images`);
  return data.images;
}

export async function uploadProductImage(productId: number, file: File, altText = "", sortOrder?: number) {
  const { data } = await api.post<{
    upload: { uploadUrl: string; fields: Record<string, string>; uploadToken: string };
  }>(`/products/${productId}/images/upload-intent`, {
    contentType: file.type,
    contentLength: file.size,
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

import axios from "axios";
import { api } from "@/services/api";

export type WishlistResponse = { accountId: number; productIds: number[]; unmergedProductIds: number[] };
export async function fetchWishlist() {
  return (await api.get<WishlistResponse>("/wishlist")).data;
}
export async function mergeWishlist(accountId: number, productIds: number[]) {
  return (await api.post<WishlistResponse>("/wishlist/merge", { accountId, productIds })).data;
}
export async function editWishlist(accountId: number, operation: "add" | "remove" | "clear", productId?: number) {
  if (operation === "add") return (await api.put<WishlistResponse>(`/wishlist/${productId}`, { accountId })).data;
  return (await api.delete<WishlistResponse>(operation === "clear" ? "/wishlist" : `/wishlist/${productId}`, { data: { accountId } })).data;
}
export function wishlistError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return "Sesija je istekla. Prijavi se ponovo da pristupiš favoritima.";
    if (error.response?.status === 404) return "Proizvod više nije dostupan.";
    if ([400, 409, 429].includes(error.response?.status ?? 0) && typeof error.response?.data?.message === "string") return error.response.data.message;
  }
  return "Favoriti trenutno nisu dostupni. Proveri vezu i pokušaj ponovo.";
}

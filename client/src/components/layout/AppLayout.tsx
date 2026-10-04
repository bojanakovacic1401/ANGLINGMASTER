import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { TopBar } from "./TopBar";
import { WishlistNotice } from "@/features/wishlist/WishlistNotice";
import { CartAddedToast } from "@/features/cart/components/CartAddedToast";

import { useAuthStore } from "@/features/auth/auth.store";

export function AppLayout() {
  const user = useAuthStore(s => s.user);
  const pricingScope = `${user?.id ?? "guest"}:${user?.customerType ?? "retail"}:${user?.wholesale?.shippingCost ?? ""}`;
  const location = useLocation();
  const isAuth = ["/prijava", "/registracija"].includes(location.pathname);
  const isHome = location.pathname === "/";
  const isProducts = location.pathname.startsWith("/proizvodi");

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname, location.search]);

  return (
    <div className={`storefront-layout flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)] ${isAuth ? "auth-layout-theme" : ""} ${isHome ? "home-layout-theme" : ""} ${isProducts ? "products-layout-theme" : ""}`}>
      <TopBar />
      <Header />
      {user?.customerType === "wholesale" && <div className="border-b border-brand-500/25 bg-brand-500/5 px-4 py-2 text-center text-xs font-semibold">B2B veleprodaja · {user.wholesale?.companyName} · Cene po komadu, naručivanje u paketima</div>}
      <CartAddedToast />
      <WishlistNotice />
      <main className="storefront-main flex-1"><Outlet key={pricingScope} /></main>
      <Footer />
    </div>
  );
}

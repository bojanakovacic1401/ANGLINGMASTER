import { Outlet, useLocation } from "react-router-dom";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { TopBar } from "./TopBar";
import { CartAddedToast } from "@/features/cart/components/CartAddedToast";

export function AppLayout() {
  const location = useLocation();
  const isHome = location.pathname === "/";
  const isProducts = location.pathname.startsWith("/proizvodi");

  return (
    <div className={`flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)] ${isHome ? "home-layout-theme" : ""} ${isProducts ? "products-layout-theme" : ""}`}>
      <TopBar />
      <Header />
      <CartAddedToast />
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}

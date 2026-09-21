import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { AboutPage } from "@/pages/AboutPage";
import { AccountDetailsPage } from "@/pages/AccountDetailsPage";
import { CartPage } from "@/pages/CartPage";
import { CategoriesPage } from "@/pages/CategoriesPage";
import { CheckoutPage } from "@/pages/CheckoutPage";
import { ContactPage } from "@/pages/ContactPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { HomePage } from "@/pages/HomePage";
import { LegalPage } from "@/pages/LegalPage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { OrdersPage } from "@/pages/OrdersPage";
import { ProductDetailsPage } from "@/pages/ProductDetailsPage";
import { ProductsPage } from "@/pages/ProductsPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { RegisterPage } from "@/pages/RegisterPage";
import { WishlistPage } from "@/pages/WishlistPage";

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <NotFoundPage />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/proizvodi", element: <ProductsPage /> },
      { path: "/proizvodi/:slug", element: <ProductDetailsPage /> },
      { path: "/kategorije", element: <CategoriesPage /> },
      { path: "/o-nama", element: <AboutPage /> },
      { path: "/kontakt", element: <ContactPage /> },
      { path: "/korpa", element: <CartPage /> },
      { path: "/porucivanje", element: <CheckoutPage /> },
      { path: "/prijava", element: <LoginPage /> },
      { path: "/registracija", element: <RegisterPage /> },
      { path: "/zaboravljena-lozinka", element: <ForgotPasswordPage /> },
      { path: "/nalog", element: <ProfilePage /> },
      { path: "/nalog/porudzbine", element: <OrdersPage /> },
      { path: "/nalog/detalji", element: <AccountDetailsPage /> },
      { path: "/nalog/liste-zelja", element: <WishlistPage /> },
      { path: "/pravila-i-obrasci/:slug", element: <LegalPage /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}

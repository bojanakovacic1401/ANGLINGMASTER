import { Navigate, createBrowserRouter, RouterProvider } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { AboutPage } from "@/pages/AboutPage";
import { AccountDetailsPage } from "@/pages/AccountDetailsPage";
import { CartPage } from "@/pages/CartPage";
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
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { ConfirmEmailChangePage } from "@/pages/ConfirmEmailChangePage";
import { WishlistPage } from "@/pages/WishlistPage";
import { VerifyEmailPage } from "@/pages/VerifyEmailPage";
import { AdminGuard } from "@/features/admin/components/AdminGuard";
import { AdminLayout } from "@/features/admin/components/AdminLayout";
import { AdminDashboardPage } from "@/features/admin/pages/AdminDashboardPage";
import { AdminProductsPage } from "@/features/admin/pages/AdminProductsPage";
import { AdminAuditPage, AdminShipmentsPage, AdminUsersPage } from "@/features/admin/pages/AdminDataPages";
import { AdminOrdersPage } from "@/features/admin/pages/AdminOrdersPage";


const router = createBrowserRouter([

  {
    element: <AdminGuard />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: "/admin", element: <AdminDashboardPage /> },
          { path: "/admin/proizvodi", element: <AdminProductsPage /> },
          { path: "/admin/porudzbine", element: <AdminOrdersPage /> },
          { path: "/admin/korisnici", element: <AdminUsersPage /> },
          { path: "/admin/isporuke", element: <AdminShipmentsPage /> },
          { path: "/admin/audit", element: <AdminAuditPage /> },
        ],
      },
    ],
  },

  {
    element: <AppLayout />,
    errorElement: <NotFoundPage />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/proizvodi", element: <ProductsPage /> },
      { path: "/kategorije", element: <Navigate to="/proizvodi" replace /> },
      { path: "/proizvodi/:slug", element: <ProductDetailsPage /> },
      { path: "/o-nama", element: <AboutPage /> },
      { path: "/kontakt", element: <ContactPage /> },
      { path: "/korpa", element: <CartPage /> },
      { path: "/porucivanje", element: <CheckoutPage /> },
      { path: "/prijava", element: <LoginPage /> },
      { path: "/registracija", element: <RegisterPage /> },
      { path: "/verify-email", element: <VerifyEmailPage /> },
      { path: "/reset-password", element: <ResetPasswordPage /> },
      { path: "/confirm-email-change", element: <ConfirmEmailChangePage /> },
      { path: "/zaboravljena-lozinka", element: <ForgotPasswordPage /> },
      { path: "/nalog", element: <ProfilePage /> },
      { path: "/nalog/porudzbine", element: <OrdersPage /> },
      { path: "/nalog/detalji", element: <AccountDetailsPage /> },
      { path: "/favoriti", element: <WishlistPage /> },
      { path: "/nalog/liste-zelja", element: <Navigate to="/favoriti" replace /> },
      { path: "/pravila-i-obrasci/:slug", element: <LegalPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}

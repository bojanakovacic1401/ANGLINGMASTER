import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { Navigate, createBrowserRouter, RouterProvider } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { AdminGuard } from "@/features/admin/components/AdminGuard";

const lazyNamed = <T extends Record<string, unknown>, K extends keyof T>(
  loader: () => Promise<T>,
  name: K,
) => lazy(async () => {
  const module = await loader();
  return { default: module[name] as ComponentType };
});

const WholesalePage = lazyNamed(() => import("@/pages/WholesalePage"), "WholesalePage");
const WholesaleActivationPage = lazyNamed(() => import("@/pages/WholesaleActivationPage"), "WholesaleActivationPage");
const AdminWholesalePage = lazyNamed(() => import("@/features/wholesale/AdminWholesalePage"), "AdminWholesalePage");
const AboutPage = lazyNamed(() => import("@/pages/AboutPage"), "AboutPage");
const AccountDetailsPage = lazyNamed(() => import("@/pages/AccountDetailsPage"), "AccountDetailsPage");
const CartPage = lazyNamed(() => import("@/pages/CartPage"), "CartPage");
const CheckoutPage = lazyNamed(() => import("@/pages/CheckoutPage"), "CheckoutPage");
const ContactPage = lazyNamed(() => import("@/pages/ContactPage"), "ContactPage");
const ForgotPasswordPage = lazyNamed(() => import("@/pages/ForgotPasswordPage"), "ForgotPasswordPage");
const LegalPage = lazyNamed(() => import("@/pages/LegalPage"), "LegalPage");
const LoginPage = lazyNamed(() => import("@/pages/LoginPage"), "LoginPage");
const OrdersPage = lazyNamed(() => import("@/pages/OrdersPage"), "OrdersPage");
const ProductDetailsPage = lazyNamed(() => import("@/pages/ProductDetailsPage"), "ProductDetailsPage");
const ProductsPage = lazyNamed(() => import("@/pages/ProductsPage"), "ProductsPage");
const ProfilePage = lazyNamed(() => import("@/pages/ProfilePage"), "ProfilePage");
const RegisterPage = lazyNamed(() => import("@/pages/RegisterPage"), "RegisterPage");
const ResetPasswordPage = lazyNamed(() => import("@/pages/ResetPasswordPage"), "ResetPasswordPage");
const ConfirmEmailChangePage = lazyNamed(() => import("@/pages/ConfirmEmailChangePage"), "ConfirmEmailChangePage");
const WishlistPage = lazyNamed(() => import("@/pages/WishlistPage"), "WishlistPage");
const VerifyEmailPage = lazyNamed(() => import("@/pages/VerifyEmailPage"), "VerifyEmailPage");

const AdminLayout = lazyNamed(() => import("@/features/admin/components/AdminLayout"), "AdminLayout");
const AdminDashboardPage = lazyNamed(() => import("@/features/admin/pages/AdminDashboardPage"), "AdminDashboardPage");
const AdminProductsPage = lazyNamed(() => import("@/features/admin/pages/AdminProductsPage"), "AdminProductsPage");
const AdminOrdersPage = lazyNamed(() => import("@/features/admin/pages/AdminOrdersPage"), "AdminOrdersPage");
const AdminUsersPage = lazyNamed(() => import("@/features/admin/pages/AdminDataPages"), "AdminUsersPage");
const AdminShipmentsPage = lazyNamed(() => import("@/features/admin/pages/AdminDataPages"), "AdminShipmentsPage");
const AdminAuditPage = lazyNamed(() => import("@/features/admin/pages/AdminDataPages"), "AdminAuditPage");

function PageFallback() {
  return (
    <div role="status" className="grid min-h-[320px] place-items-center bg-[var(--bg)]">
      <span className="sr-only">Učitavanje stranice</span>
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" />
    </div>
  );
}

function deferred(element: ReactNode) {
  return <Suspense fallback={<PageFallback />}>{element}</Suspense>;
}

const router = createBrowserRouter([
  {
    element: <AdminGuard />,
    children: [
      {
        element: deferred(<AdminLayout />),
        children: [
          { path: "/admin", element: deferred(<AdminDashboardPage />) },
          { path: "/admin/proizvodi", element: deferred(<AdminProductsPage />) },
          { path: "/admin/porudzbine", element: deferred(<AdminOrdersPage />) },
          { path: "/admin/veleprodaja", element: deferred(<AdminWholesalePage />) },
          { path: "/admin/korisnici", element: deferred(<AdminUsersPage />) },
          { path: "/admin/isporuke", element: deferred(<AdminShipmentsPage />) },
          { path: "/admin/audit", element: deferred(<AdminAuditPage />) },
        ],
      },
    ],
  },
  {
    element: <AppLayout />,
    errorElement: <NotFoundPage />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/proizvodi", element: deferred(<ProductsPage />) },
      { path: "/kategorije", element: <Navigate to="/proizvodi" replace /> },
      { path: "/proizvodi/:slug", element: deferred(<ProductDetailsPage />) },
      { path: "/o-nama", element: deferred(<AboutPage />) },
      { path: "/veleprodaja", element: deferred(<WholesalePage />) },
      { path: "/b2b/aktivacija", element: deferred(<WholesaleActivationPage />) },
      { path: "/kontakt", element: deferred(<ContactPage />) },
      { path: "/korpa", element: deferred(<CartPage />) },
      { path: "/porucivanje", element: deferred(<CheckoutPage />) },
      { path: "/prijava", element: deferred(<LoginPage />) },
      { path: "/registracija", element: deferred(<RegisterPage />) },
      { path: "/verify-email", element: deferred(<VerifyEmailPage />) },
      { path: "/reset-password", element: deferred(<ResetPasswordPage />) },
      { path: "/confirm-email-change", element: deferred(<ConfirmEmailChangePage />) },
      { path: "/zaboravljena-lozinka", element: deferred(<ForgotPasswordPage />) },
      { path: "/nalog", element: deferred(<ProfilePage />) },
      { path: "/nalog/porudzbine", element: deferred(<OrdersPage />) },
      { path: "/nalog/detalji", element: deferred(<AccountDetailsPage />) },
      { path: "/favoriti", element: deferred(<WishlistPage />) },
      { path: "/nalog/liste-zelja", element: <Navigate to="/favoriti" replace /> },
      { path: "/pravila-i-obrasci/:slug", element: deferred(<LegalPage />) },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}

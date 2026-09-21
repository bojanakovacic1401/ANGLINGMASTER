import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/auth.store";

export function AdminGuard() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const hydrated = useAuthStore((state) => state.hydrated);

  if (!hydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--bg)]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-brand-500" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/prijava" replace state={{ from: location.pathname }} />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  // Backend intentionally blocks all admin endpoints until MFA is enabled.
  // Send the administrator directly to the existing MFA setup instead of
  // allowing every admin request to fail with "Admin MFA is required.".
  if (!user.mfaEnabled) {
    return <Navigate to="/nalog/detalji?mfa=required" replace />;
  }

  return <Outlet />;
}

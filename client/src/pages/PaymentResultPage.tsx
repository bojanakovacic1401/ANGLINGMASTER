import { Navigate } from "react-router-dom";

/**
 * Legacy compatibility component.
 *
 * Card payments are intentionally hidden from the current frontend. Keeping
 * this file compile-safe lets the backend payment integration remain available
 * for a future feature-flagged re-enable without exposing payment UI today.
 */
export function PaymentResultPage() {
  return <Navigate to="/nalog/porudzbine" replace />;
}

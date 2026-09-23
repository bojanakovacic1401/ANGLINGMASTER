import type { ReactNode } from "react";
import { WishlistBootstrap } from "@/features/wishlist/WishlistBootstrap";
import { AuthBootstrap } from "@/features/auth/AuthBootstrap";
import { ThemeProvider } from "./ThemeProvider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AuthBootstrap><WishlistBootstrap>{children}</WishlistBootstrap></AuthBootstrap>
    </ThemeProvider>
  );
}

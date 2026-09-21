import type { ReactNode } from "react";
import { AuthBootstrap } from "@/features/auth/AuthBootstrap";
import { ThemeProvider } from "./ThemeProvider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AuthBootstrap>{children}</AuthBootstrap>
    </ThemeProvider>
  );
}

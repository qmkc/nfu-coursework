"use client";

import type { ReactNode } from "react";
import { ColorModeProvider } from "@/lib/color-mode-context";
import { AuthProvider } from "@/lib/auth-context";
import { ToastProvider } from "@/lib/toast-context";
import { TooltipProvider } from "@/components/ui/Tooltip";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ColorModeProvider>
      <ToastProvider>
        <AuthProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </AuthProvider>
      </ToastProvider>
    </ColorModeProvider>
  );
}

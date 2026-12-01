"use client";

import type { ReactNode } from "react";
import { ColorModeProvider } from "@/lib/color-mode-context";
import { AuthProvider } from "@/lib/auth-context";
import { TooltipProvider } from "@/components/ui/Tooltip";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ColorModeProvider>
      <AuthProvider>
        <TooltipProvider>{children}</TooltipProvider>
      </AuthProvider>
    </ColorModeProvider>
  );
}

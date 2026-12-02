import type { ReactNode } from "react";
import { RequireAuthGate } from "@/components/auth/require-auth-gate";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuthGate>
      <DashboardShell>{children}</DashboardShell>
    </RequireAuthGate>
  );
}

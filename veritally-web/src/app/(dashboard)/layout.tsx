import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { InspectionProvider } from "@/features/inspections/inspection-store";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <InspectionProvider>
      <AppShell>{children}</AppShell>
    </InspectionProvider>
  );
}

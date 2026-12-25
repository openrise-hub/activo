import { Suspense } from "react";
import { InvoicesScreen } from "@/components/invoices/invoices-screen";
import { AppShell } from "@/components/shell/app-shell";
import { TableScreenSkeleton } from "@/components/ui/screen-skeleton";

export default function InvoicesPage() {
  return (
    <AppShell>
      <Suspense fallback={<TableScreenSkeleton label="Loading invoices" />}>
        <InvoicesScreen />
      </Suspense>
    </AppShell>
  );
}

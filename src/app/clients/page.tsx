import { Suspense } from "react";
import { ClientsScreen } from "@/components/clients/clients-screen";
import { AppShell } from "@/components/shell/app-shell";
import { ClientsScreenSkeleton } from "@/components/ui/screen-skeleton";

export default function ClientsPage() {
  return (
    <AppShell>
      <Suspense fallback={<ClientsScreenSkeleton />}>
        <ClientsScreen />
      </Suspense>
    </AppShell>
  );
}

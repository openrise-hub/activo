import { Suspense } from "react";
import { ItemsScreen } from "@/components/items/items-screen";
import { AppShell } from "@/components/shell/app-shell";
import { TableScreenSkeleton } from "@/components/ui/screen-skeleton";

export default function ItemsPage() {
  return (
    <AppShell>
      <Suspense fallback={<TableScreenSkeleton label="Loading items" />}>
        <ItemsScreen />
      </Suspense>
    </AppShell>
  );
}

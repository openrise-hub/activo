import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { StockScreen } from "@/components/stock/stock-screen";
import { StockScreenSkeleton } from "@/components/ui/screen-skeleton";

export default function StockPage() {
  return (
    <AppShell>
      <Suspense fallback={<StockScreenSkeleton />}>
        <StockScreen />
      </Suspense>
    </AppShell>
  );
}

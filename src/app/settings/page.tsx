import { Suspense } from "react";
import { SettingsScreen } from "@/components/company/settings-screen";
import { AppShell } from "@/components/shell/app-shell";
import { SettingsScreenSkeleton } from "@/components/ui/screen-skeleton";

export default function SettingsPage() {
  return (
    <AppShell>
      <Suspense fallback={<SettingsScreenSkeleton />}>
        <SettingsScreen />
      </Suspense>
    </AppShell>
  );
}

import { DashboardScreen } from "@/components/dashboard/dashboard-screen";
import { AppShell } from "@/components/shell/app-shell";

export default function HomePage() {
  return (
    <AppShell>
      <DashboardScreen />
    </AppShell>
  );
}

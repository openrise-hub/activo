"use client";

import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { Download, FilePlus2, PackagePlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { OnboardingScreen } from "@/components/company/onboarding-screen";
import {
  DashboardKpiGrid,
  LowStockAlertsPanel,
  RecentActivityPanels,
} from "@/components/dashboard/dashboard-panels";
import { SalesMarginChart } from "@/components/dashboard/sales-margin-chart";
import { StockDrawer } from "@/components/stock/stock-drawer";
import { DashboardSkeleton } from "@/components/ui/screen-skeleton";
import {
  buildWorkspaceBackupJson,
  computeDashboardMetrics,
} from "@/lib/domain/dashboard";
import { useBilling } from "@/lib/workspace/billing-store";
import { useInventory } from "@/lib/workspace/inventory-store";
import { useWorkspace } from "@/lib/workspace/store";

function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function DashboardHeader({
  companyName,
  currency,
  defaultTaxRateBps,
  onExportBackup,
}: {
  readonly companyName: string;
  readonly currency: string;
  readonly defaultTaxRateBps: number;
  readonly onExportBackup: () => void;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1
          id="dashboard-heading"
          className="text-2xl font-semibold tracking-tight text-balance"
        >
          {companyName}
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
          {currency}, {(defaultTaxRateBps / 100).toFixed(2)}% default tax
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={onExportBackup} className="activo-btn-secondary">
          <Download aria-hidden="true" className="h-4 w-4" />
          <span>Export Backup</span>
        </Button>
        <Link href="/items" className="activo-btn-secondary">
          <PackagePlus aria-hidden="true" className="h-4 w-4" />
          <span>Manage Items</span>
        </Link>
        <Link href="/invoices" className="activo-btn-primary">
          <FilePlus2 aria-hidden="true" className="h-4 w-4" />
          <span>Create Invoice</span>
        </Link>
      </div>
    </header>
  );
}

export function DashboardScreen() {
  const { hydrated, activeCompany } = useWorkspace();
  const { items, lots, movements } = useInventory();
  const { clients, invoices, invoiceLines } = useBilling();
  const [restockItemId, setRestockItemId] = useState<string | null>(null);

  const itemsById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items]
  );
  const metrics = useMemo(
    () => computeDashboardMetrics(items, invoices, 30),
    [items, invoices]
  );
  const restockItem =
    restockItemId === null ? null : (itemsById.get(restockItemId) ?? null);
  const restockLots = useMemo(
    () =>
      restockItem === null
        ? []
        : lots
            .filter((l) => l.itemId === restockItem.id && l.quantityRemaining > 0)
            .sort((a, b) => a.receivedAt - b.receivedAt),
    [lots, restockItem]
  );

  if (!hydrated) {
    return <DashboardSkeleton />;
  }
  if (activeCompany === null) {
    return <OnboardingScreen redirectToHome={false} />;
  }

  return (
    <section aria-labelledby="dashboard-heading" className="space-y-6">
      <DashboardHeader
        companyName={activeCompany.name}
        currency={activeCompany.currency}
        defaultTaxRateBps={activeCompany.defaultTaxRateBps}
        onExportBackup={() => {
          const json = buildWorkspaceBackupJson({
            companyName: activeCompany.name,
            exportedAt: Date.now(),
            items,
            lots,
            movements,
            clients,
            invoices,
            invoiceLines,
          });
          downloadJsonFile(`${activeCompany.slug}-backup.json`, json);
          toast.success("Local JSON backup downloaded.");
        }}
      />

      <DashboardKpiGrid metrics={metrics} currency={activeCompany.currency} />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <SalesMarginChart
          series={metrics.dailySeries}
          currency={activeCompany.currency}
        />
        <LowStockAlertsPanel
          items={metrics.lowStockItems}
          activeItemCount={metrics.activeItemCount}
          onQuickRestock={setRestockItemId}
        />
      </div>

      <RecentActivityPanels
        movements={movements}
        invoices={invoices}
        itemsById={itemsById}
        currency={activeCompany.currency}
      />

      {restockItem !== null && (
        <StockDrawer
          key={restockItem.id}
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              setRestockItemId(null);
            }
          }}
          item={restockItem}
          openLots={restockLots}
          currency={activeCompany.currency}
        />
      )}
    </section>
  );
}

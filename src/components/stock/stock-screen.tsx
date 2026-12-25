"use client";

import { Button } from "@ui-sdk/react/button";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Layers } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { OnboardingScreen } from "@/components/company/onboarding-screen";
import { StockDrawer } from "@/components/stock/stock-drawer";
import { StockScreenSkeleton } from "@/components/ui/screen-skeleton";
import type {
  ItemRecord,
  StockMovementRecord,
  StockMovementType,
} from "@/lib/domain/inventory";
import { formatMoneyCents } from "@/lib/domain/money";
import { useInventory } from "@/lib/workspace/inventory-store";
import { useWorkspace } from "@/lib/workspace/store";

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  in: "Stock In",
  out: "Stock Out",
  adjustment: "Adjustment",
  invoice_issue: "Invoice",
  invoice_void: "Void Return",
};

function MovementTypeBadge({ type }: { readonly type: StockMovementType }) {
  const isIncoming = type === "in" || type === "invoice_void";
  return (
    <span
      className={
        isIncoming
          ? "inline-flex items-center gap-1 rounded-full bg-[var(--status-success-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-success)]"
          : "inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-warning)]"
      }
    >
      {isIncoming ? (
        <ArrowDownLeft aria-hidden="true" className="h-3 w-3" />
      ) : (
        <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
      )}
      <span>{MOVEMENT_LABELS[type]}</span>
    </span>
  );
}

function StockSummaryCards({
  items,
  currency,
}: {
  readonly items: readonly ItemRecord[];
  readonly currency: string;
}) {
  const active = items.filter((item) => !item.archived);
  const totalUnits = active.reduce((sum, item) => sum + item.quantityOnHand, 0);
  const totalValueCents = active.reduce((sum, item) => sum + item.fifoValueCents, 0);
  const lowCount = active.filter(
    (item) => item.quantityOnHand <= item.lowStockThreshold
  ).length;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <article className="activo-card p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
          FIFO Inventory Value
        </p>
        <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
          {formatMoneyCents(totalValueCents, currency)}
        </p>
      </article>
      <article className="activo-card p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
          Total Units On Hand
        </p>
        <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
          {totalUnits}
        </p>
      </article>
      <article className="activo-card p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
          Low / Out of Stock
        </p>
        <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
          {lowCount}
        </p>
      </article>
    </div>
  );
}

function StockItemsGrid({
  items,
  currency,
  onSelect,
}: {
  readonly items: readonly ItemRecord[];
  readonly currency: string;
  readonly onSelect: (itemId: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="activo-card p-8 text-center">
        <p className="text-sm font-medium">No active items to track yet.</p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Create items in the catalog first, then add FIFO stock lots here.
        </p>
        <Link href="/items" className="activo-btn-primary mt-4 inline-flex">
          Go to Items Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const isLow = item.quantityOnHand <= item.lowStockThreshold;
        return (
          <article
            key={item.id}
            className="activo-card flex flex-col justify-between gap-3 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold">{item.name}</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {item.category}
                  {item.sku !== undefined ? ` · ${item.sku}` : ""}
                </p>
              </div>
              {isLow && (
                <span className="shrink-0 rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-[0.6875rem] font-medium text-[var(--status-warning)]">
                  Reorder
                </span>
              )}
            </div>

            <div className="flex items-end justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums">
                  {item.quantityOnHand}{" "}
                  <span className="text-xs font-normal text-[var(--text-secondary)]">
                    {item.unit}
                  </span>
                </p>
                <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                  FIFO {formatMoneyCents(item.fifoValueCents, currency)}
                </p>
              </div>
              <Button
                onClick={() => onSelect(item.id)}
                className="activo-btn-secondary h-9 px-3 text-xs"
              >
                <ArrowLeftRight aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Move Stock</span>
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function MovementLedger({
  movements,
  itemsById,
  currency,
}: {
  readonly movements: readonly StockMovementRecord[];
  readonly itemsById: ReadonlyMap<string, ItemRecord>;
  readonly currency: string;
}) {
  return (
    <section aria-labelledby="ledger-heading" className="space-y-3">
      <h2 id="ledger-heading" className="text-base font-semibold tracking-tight">
        Movement History
      </h2>
      {movements.length === 0 ? (
        <div className="activo-card p-6 text-center text-sm text-[var(--text-secondary)]">
          No stock movements recorded yet.
        </div>
      ) : (
        <div className="activo-card overflow-x-auto">
          <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Delta</th>
                <th className="px-4 py-3 text-right">Unit Cost</th>
                <th className="px-4 py-3 text-right">Total COGS / Value</th>
                <th className="px-4 py-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {movements.map((mov) => {
                const item = itemsById.get(mov.itemId);
                return (
                  <tr key={mov.id}>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(mov.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {item?.name ?? "Deleted item"}
                    </td>
                    <td className="px-4 py-2.5">
                      <MovementTypeBadge type={mov.type} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {mov.quantityDelta > 0
                        ? `+${mov.quantityDelta}`
                        : mov.quantityDelta}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatMoneyCents(mov.unitCostCents, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatMoneyCents(mov.totalCostCents, currency)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[var(--text-secondary)]">
                      {mov.note ?? "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function StockScreen() {
  const { hydrated, activeCompany } = useWorkspace();
  const { items, lots, movements } = useInventory();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const activeItems = useMemo(
    () => items.filter((item) => !item.archived),
    [items]
  );
  const itemsById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items]
  );
  const selectedItem =
    selectedItemId === null ? null : (itemsById.get(selectedItemId) ?? null);
  const selectedItemLots = useMemo(
    () =>
      selectedItem === null
        ? []
        : lots
            .filter(
              (lot) => lot.itemId === selectedItem.id && lot.quantityRemaining > 0
            )
            .sort((a, b) => a.receivedAt - b.receivedAt),
    [lots, selectedItem]
  );

  if (!hydrated) {
    return <StockScreenSkeleton />;
  }
  if (activeCompany === null) {
    return <OnboardingScreen redirectToHome={false} />;
  }

  return (
    <section aria-labelledby="stock-heading" className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="stock-heading" className="text-2xl font-semibold tracking-tight">
            Stock &amp; FIFO Layers
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Record Stock In lots, Stock Out COGS consumption, and recount adjustments.
          </p>
        </div>
        <Link href="/items" className="activo-btn-secondary">
          <Layers aria-hidden="true" className="h-4 w-4" />
          <span>Manage Catalog</span>
        </Link>
      </header>

      <StockSummaryCards items={items} currency={activeCompany.currency} />
      <StockItemsGrid
        items={activeItems}
        currency={activeCompany.currency}
        onSelect={setSelectedItemId}
      />
      <MovementLedger
        movements={movements}
        itemsById={itemsById}
        currency={activeCompany.currency}
      />

      {selectedItem !== null && (
        <StockDrawer
          key={selectedItem.id}
          open={true}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setSelectedItemId(null);
            }
          }}
          item={selectedItem}
          openLots={selectedItemLots}
          currency={activeCompany.currency}
        />
      )}
    </section>
  );
}

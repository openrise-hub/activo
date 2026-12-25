"use client";

import { ArrowDownLeft, ArrowUpRight, ChevronRight, Layers } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
import { formatPluralCount } from "@/lib/i18n/plural";
import { useInventory } from "@/lib/workspace/inventory-store";
import { useWorkspace } from "@/lib/workspace/store";

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  in: "Stock In",
  out: "Stock Out",
  adjustment: "Adjustment",
  invoice_issue: "Invoice",
  invoice_void: "Void Return",
};

function MovementTypeCell({
  type,
  quantityDelta,
}: {
  readonly type: StockMovementType;
  readonly quantityDelta: number;
}) {
  const isIncoming = type === "in" || type === "invoice_void";
  const isException = type === "invoice_void" || (type === "adjustment" && quantityDelta < 0);

  if (isException) {
    return (
      <span
        className={
          type === "invoice_void"
            ? "inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-warning)]"
            : "inline-flex items-center gap-1 rounded-full bg-[var(--status-danger-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-danger)]"
        }
      >
        {isIncoming ? (
          <ArrowDownLeft aria-hidden="true" className="h-3 w-3 shrink-0" />
        ) : (
          <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0" />
        )}
        <span>{MOVEMENT_LABELS[type]}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
      {isIncoming ? (
        <ArrowDownLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--status-success)]" />
      ) : (
        <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
      )}
      <span>{MOVEMENT_LABELS[type]}</span>
    </span>
  );
}

function StockItemsTable({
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
    <div className="activo-card overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
            <th className="px-4 py-3">Item</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3 text-right">On Hand</th>
            <th className="px-4 py-3 text-right">FIFO Value</th>
            <th className="px-4 py-3">Alert</th>
            <th className="w-10 px-4 py-3 text-right">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {items.map((item) => {
            const isLow = item.quantityOnHand <= item.lowStockThreshold;
            return (
              <tr
                key={item.id}
                className="activo-list-row activo-row-interactive relative"
              >
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    aria-label={`Move stock for ${item.name}`}
                    className="activo-focusable min-h-[28px] w-full text-left after:absolute after:inset-0"
                  >
                    <p className="wrap-anywhere font-medium text-[var(--text-primary)]">
                      {item.name}
                    </p>
                    {item.sku !== undefined && (
                      <p className="wrap-anywhere font-mono text-xs text-[var(--text-secondary)]">
                        {item.sku}
                      </p>
                    )}
                  </button>
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {item.category}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                  {item.quantityOnHand} {item.unit}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                  {formatMoneyCents(item.fifoValueCents, currency)}
                </td>
                <td className="px-4 py-3">
                  {isLow ? (
                    <span className="inline-flex rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-warning)]">
                      {item.quantityOnHand === 0 ? "Out" : "Reorder"}
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--text-secondary)]">-</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <ChevronRight
                    aria-hidden="true"
                    className="ml-auto h-4 w-4 text-[var(--text-secondary)]"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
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
              <tr className="border-b border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Delta</th>
                <th className="px-4 py-3 text-right">Unit Cost</th>
                <th className="px-4 py-3 text-right">Total Value</th>
                <th className="px-4 py-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {movements.map((mov) => {
                const item = itemsById.get(mov.itemId);
                return (
                  <tr key={mov.id} className="activo-list-row">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(mov.createdAt)}
                    </td>
                    <td className="wrap-anywhere px-4 py-2.5 font-medium">
                      {item?.name ?? "Deleted item"}
                    </td>
                    <td className="px-4 py-2.5">
                      <MovementTypeCell
                        type={mov.type}
                        quantityDelta={mov.quantityDelta}
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                      {mov.quantityDelta > 0
                        ? `+${mov.quantityDelta}`
                        : mov.quantityDelta}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatMoneyCents(mov.unitCostCents, currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatMoneyCents(mov.totalCostCents, currency)}
                    </td>
                    <td className="wrap-anywhere px-4 py-2.5 text-xs text-[var(--text-secondary)]">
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hydrated, activeCompany } = useWorkspace();
  const { items, lots, movements } = useInventory();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const queryItemId = searchParams.get("item");
  const activeItemId = selectedItemId ?? queryItemId;

  const activeItems = useMemo(
    () => items.filter((item) => !item.archived),
    [items]
  );
  const totalValueCents = useMemo(
    () => activeItems.reduce((sum, item) => sum + item.fifoValueCents, 0),
    [activeItems]
  );
  const itemsById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items]
  );
  const selectedItem =
    activeItemId === null ? null : (itemsById.get(activeItemId) ?? null);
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
          <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
            {formatPluralCount(activeItems.length, "active item", "active items")},{" "}
            FIFO value {formatMoneyCents(totalValueCents, activeCompany.currency)}
          </p>
        </div>
        <Link href="/items" className="activo-btn-secondary">
          <Layers aria-hidden="true" className="h-4 w-4" />
          <span>Manage Catalog</span>
        </Link>
      </header>

      <StockItemsTable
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
              if (queryItemId !== null) {
                router.replace("/stock");
              }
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

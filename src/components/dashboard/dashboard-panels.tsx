"use client";

import { Button } from "@ui-sdk/react/button";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  PackagePlus,
} from "lucide-react";
import Link from "next/link";
import type { InvoiceRecord } from "@/lib/domain/billing";
import type { DashboardMetrics } from "@/lib/domain/dashboard";
import type { ItemRecord, StockMovementRecord } from "@/lib/domain/inventory";
import { formatMoneyCents } from "@/lib/domain/money";
import { formatPluralCount } from "@/lib/i18n/plural";

export function DashboardKpiGrid({
  metrics,
  currency,
}: {
  readonly metrics: DashboardMetrics;
  readonly currency: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <article className="activo-card p-4">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          FIFO inventory value
        </p>
        <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
          {formatMoneyCents(metrics.totalInventoryValueCents, currency)}
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {formatPluralCount(metrics.activeItemCount, "active item", "active items")}
        </p>
      </article>

      <article className="activo-card p-4">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          30-day sales
        </p>
        <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
          {formatMoneyCents(metrics.periodSalesCents, currency)}
        </p>
        <p className="mt-1 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
          COGS {formatMoneyCents(metrics.periodCogsCents, currency)}
        </p>
      </article>

      <article className="activo-card p-4">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          FIFO gross margin
        </p>
        <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[var(--status-success)]">
          {formatMoneyCents(metrics.periodGrossMarginCents, currency)}
        </p>
        <p className="mt-1 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
          {metrics.grossMarginPercent}% margin
        </p>
      </article>

      <article className="activo-card p-4">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          Low-stock alerts
        </p>
        <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">
          {metrics.lowStockItems.length}
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          At or below threshold
        </p>
      </article>
    </div>
  );
}

export function LowStockAlertsPanel({
  items,
  activeItemCount,
  onQuickRestock,
}: {
  readonly items: readonly ItemRecord[];
  readonly activeItemCount: number;
  readonly onQuickRestock: (itemId: string) => void;
}) {
  return (
    <section aria-labelledby="low-stock-heading" className="activo-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle
            aria-hidden="true"
            className="h-4 w-4 text-[var(--status-warning)]"
          />
          <h2 id="low-stock-heading" className="text-sm font-semibold">
            Low-Stock Alerts
          </h2>
        </div>
        <Link
          href="/stock"
          className="activo-focusable rounded text-xs font-medium text-[var(--accent-primary)] hover:underline"
        >
          View all stock
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="mt-4 text-xs text-[var(--text-secondary)]">
          {activeItemCount === 0
            ? "Add items to track reorder thresholds."
            : "All active items are above their reorder thresholds."}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
          {items.slice(0, 6).map((item) => (
            <li
              key={item.id}
              className="flex min-h-[44px] items-center justify-between gap-2 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{item.name}</p>
                <p className="font-mono text-xs tabular-nums text-[var(--status-warning)]">
                  {item.quantityOnHand} / {item.lowStockThreshold} {item.unit}
                </p>
              </div>
              <Button
                onClick={() => onQuickRestock(item.id)}
                className="activo-btn-secondary h-9 shrink-0 px-3 text-xs"
              >
                <PackagePlus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Restock</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentMovementsPanel({
  movements,
  itemsById,
  currency,
}: {
  readonly movements: readonly StockMovementRecord[];
  readonly itemsById: ReadonlyMap<string, ItemRecord>;
  readonly currency: string;
}) {
  return (
    <section aria-labelledby="recent-movements-heading" className="activo-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="recent-movements-heading" className="text-sm font-semibold">
          Recent Stock Movements
        </h2>
        <Link
          href="/stock"
          className="activo-focusable rounded text-xs font-medium text-[var(--accent-primary)] hover:underline"
        >
          Full ledger
        </Link>
      </div>
      {movements.length === 0 ? (
        <p className="mt-4 text-xs text-[var(--text-secondary)]">
          No stock movements recorded yet.
        </p>
      ) : (
        <ul className="-mx-2 mt-3 divide-y divide-[var(--border-subtle)] text-xs">
          {movements.slice(0, 5).map((mov) => {
            const incoming = mov.quantityDelta > 0;
            return (
              <li key={mov.id}>
                <Link
                  href={`/stock?item=${mov.itemId}`}
                  className="activo-row-interactive flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-2 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {incoming ? (
                      <ArrowDownLeft
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-[var(--status-success)]"
                      />
                    ) : (
                      <ArrowUpRight
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-[var(--status-warning)]"
                      />
                    )}
                    <span className="truncate font-medium">
                      {itemsById.get(mov.itemId)?.name ?? "Item"}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono tabular-nums text-[var(--text-secondary)]">
                    <span>{incoming ? `+${mov.quantityDelta}` : mov.quantityDelta}</span>
                    <span>{formatMoneyCents(mov.totalCostCents, currency)}</span>
                    <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function RecentInvoicesPanel({
  invoices,
}: {
  readonly invoices: readonly InvoiceRecord[];
}) {
  return (
    <section aria-labelledby="recent-invoices-heading" className="activo-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="recent-invoices-heading" className="text-sm font-semibold">
          Recent Invoices
        </h2>
        <Link
          href="/invoices"
          className="activo-focusable rounded text-xs font-medium text-[var(--accent-primary)] hover:underline"
        >
          All invoices
        </Link>
      </div>
      {invoices.length === 0 ? (
        <p className="mt-4 text-xs text-[var(--text-secondary)]">
          No invoices issued yet.
        </p>
      ) : (
        <ul className="-mx-2 mt-3 divide-y divide-[var(--border-subtle)] text-xs">
          {invoices.slice(0, 5).map((inv) => (
            <li key={inv.id}>
              <Link
                href="/invoices"
                className="activo-row-interactive flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-2 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-mono font-semibold">{inv.invoiceNumber}</p>
                  <p className="truncate text-[var(--text-secondary)]">
                    {inv.clientNameSnapshot}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono font-medium tabular-nums">
                    {formatMoneyCents(inv.totalCents, inv.currency)}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RecentActivityPanels({
  movements,
  invoices,
  itemsById,
  currency,
}: {
  readonly movements: readonly StockMovementRecord[];
  readonly invoices: readonly InvoiceRecord[];
  readonly itemsById: ReadonlyMap<string, ItemRecord>;
  readonly currency: string;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <RecentMovementsPanel
        movements={movements}
        itemsById={itemsById}
        currency={currency}
      />
      <RecentInvoicesPanel invoices={invoices} />
    </div>
  );
}

"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { Archive, ArrowLeftRight, ChevronRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import type { ItemRecord } from "@/lib/domain/inventory";
import { formatMoneyCents } from "@/lib/domain/money";

function StockAlertCell({ item }: { readonly item: ItemRecord }) {
  if (item.archived) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
        Archived
      </span>
    );
  }
  if (item.quantityOnHand === 0) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-[var(--status-danger-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-danger)]">
        Out of stock
      </span>
    );
  }
  if (item.quantityOnHand <= item.lowStockThreshold) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-warning)]">
        Low stock
      </span>
    );
  }
  return <span className="text-xs text-[var(--text-secondary)]">-</span>;
}

function ItemRowActions({
  item,
  onToggleArchive,
}: {
  readonly item: ItemRecord;
  readonly onToggleArchive: () => void;
}) {
  return (
    <div className="relative z-10 flex items-center justify-end gap-1.5">
      <Link
        href={`/stock?item=${item.id}`}
        aria-label={`Adjust stock for ${item.name}`}
        className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] sm:h-8 sm:w-8"
      >
        <ArrowLeftRight aria-hidden="true" className="h-3.5 w-3.5" />
      </Link>
      {item.archived ? (
        <Button
          aria-label={`Restore ${item.name}`}
          onClick={onToggleArchive}
          className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] sm:h-8 sm:w-8"
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <AlertDialog>
          <AlertDialogTrigger
            aria-label={`Archive ${item.name}`}
            className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] sm:h-8 sm:w-8"
          >
            <Archive aria-hidden="true" className="h-3.5 w-3.5" />
          </AlertDialogTrigger>
          <AlertDialogBackdrop className="fixed inset-0 z-50 bg-black/45" />
          <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <AlertDialogTitle className="text-base font-semibold">
              Archive {item.name}?
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-2 text-sm text-[var(--text-secondary)]">
              Archived items stay in historical invoices and movement logs and can be restored anytime.
            </AlertDialogDescription>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialogClose className="activo-btn-secondary">Cancel</AlertDialogClose>
              <AlertDialogClose
                value="confirm"
                data-agent-confirm={`Archive ${item.name}`}
                onClick={onToggleArchive}
                className="activo-btn-primary bg-[var(--status-danger)] text-white"
              >
                Confirm Archive
              </AlertDialogClose>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <ChevronRight
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
      />
    </div>
  );
}

function ItemRow({
  item,
  currency,
  onEdit,
  onToggleArchive,
}: {
  readonly item: ItemRecord;
  readonly currency: string;
  readonly onEdit: () => void;
  readonly onToggleArchive: () => void;
}) {
  return (
    <tr className="activo-list-row activo-row-interactive relative [transform:translateZ(0)]">
      <td className="px-4 py-3">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${item.name}`}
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
      <td className="px-4 py-3 text-[var(--text-secondary)]">{item.category}</td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
        {formatMoneyCents(item.salePriceCents, currency)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
        {item.quantityOnHand} {item.unit}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
        {formatMoneyCents(item.fifoValueCents, currency)}
      </td>
      <td className="px-4 py-3">
        <StockAlertCell item={item} />
      </td>
      <td className="px-4 py-3">
        <ItemRowActions item={item} onToggleArchive={onToggleArchive} />
      </td>
    </tr>
  );
}

export function ItemsTable({
  items,
  currency,
  onEdit,
  onToggleArchive,
}: {
  readonly items: readonly ItemRecord[];
  readonly currency: string;
  readonly onEdit: (item: ItemRecord) => void;
  readonly onToggleArchive: (item: ItemRecord) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="activo-card p-8 text-center">
        <p className="text-sm font-medium">No matching items found.</p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Add your first product or adjust your active filters.
        </p>
      </div>
    );
  }

  return (
    <div className="activo-card relative overflow-x-auto">
      <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
            <th className="px-4 py-3">Item</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3 text-right">Sale Price</th>
            <th className="px-4 py-3 text-right">On Hand</th>
            <th className="px-4 py-3 text-right">FIFO Value</th>
            <th className="px-4 py-3">Alert</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              currency={currency}
              onEdit={() => onEdit(item)}
              onToggleArchive={() => onToggleArchive(item)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

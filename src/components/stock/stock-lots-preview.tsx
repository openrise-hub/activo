"use client";

import { useMemo } from "react";
import { consumeLotsFifo } from "@/lib/domain/fifo";
import type { StockLotRecord } from "@/lib/domain/inventory";
import { formatMoneyCents } from "@/lib/domain/money";

export type StockMode = "in" | "out" | "adjustment";

function getOutgoingQuantity(mode: StockMode, qty: number): number {
  if (mode === "out") {
    return qty > 0 ? qty : 0;
  }
  if (mode === "adjustment" && qty < 0) {
    return Math.abs(qty);
  }
  return 0;
}

export function OpenLotsPreview({
  lots,
  unit,
  currency,
}: {
  readonly lots: readonly StockLotRecord[];
  readonly unit: string;
  readonly currency: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
        Open FIFO Lots ({lots.length})
      </p>
      {lots.length === 0 ? (
        <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
          No open lots yet. Record a Stock In movement to add a cost layer.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5 text-xs">
          {lots.map((lot) => (
            <li
              key={lot.id}
              className="flex items-center justify-between gap-2 font-mono tabular-nums"
            >
              <span className="text-[var(--text-secondary)]">
                {new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                }).format(lot.receivedAt)}
                {lot.reference !== undefined ? ` · ${lot.reference}` : ""}
              </span>
              <span>
                {lot.quantityRemaining} {unit} @{" "}
                {formatMoneyCents(lot.unitCostCents, currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CogsPreviewBox({
  mode,
  quantityText,
  openLots,
  currency,
}: {
  readonly mode: StockMode;
  readonly quantityText: string;
  readonly openLots: readonly StockLotRecord[];
  readonly currency: string;
}) {
  const preview = useMemo(() => {
    const qty = Number(quantityText);
    if (!Number.isInteger(qty) || qty === 0) {
      return null;
    }
    const outgoingQty = getOutgoingQuantity(mode, qty);
    if (outgoingQty <= 0) {
      return null;
    }
    return consumeLotsFifo(
      openLots.map((lot) => ({
        id: lot.id,
        receivedAt: lot.receivedAt,
        quantityRemaining: lot.quantityRemaining,
        unitCostCents: lot.unitCostCents,
      })),
      outgoingQty
    );
  }, [mode, quantityText, openLots]);

  if (preview === null) {
    return null;
  }
  if (!preview.ok) {
    return (
      <p
        role="alert"
        className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
      >
        {preview.reason === "insufficient_stock"
          ? `Insufficient stock: only ${preview.availableQuantity} available.`
          : "Enter a valid whole number quantity."}
      </p>
    );
  }
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-soft)]/50 px-3 py-2.5 text-xs">
      <p className="font-semibold text-[var(--accent-soft-ink)]">
        Estimated FIFO COGS:{" "}
        <span className="font-mono tabular-nums">
          {formatMoneyCents(preview.totalCostCents, currency)}
        </span>
      </p>
      <p className="mt-0.5 text-[var(--text-secondary)]">
        Consumes {preview.consumptions.length} oldest FIFO{" "}
        {preview.consumptions.length === 1 ? "lot" : "lots"}.
      </p>
    </div>
  );
}

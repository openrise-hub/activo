"use client";

import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { ClientRecord, DraftInvoiceLine } from "@/lib/domain/billing";
import type { ItemRecord } from "@/lib/domain/inventory";
import { calculateInvoiceTotals, formatMoneyCents } from "@/lib/domain/money";

export const WALK_IN_VALUE = "__walk_in__";

export function ClientPicker({
  clients,
  value,
  onChange,
}: {
  readonly clients: readonly ClientRecord[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  const options = [
    { value: WALK_IN_VALUE, label: "Walk-in Customer" },
    ...clients.map((c) => ({ value: c.id, label: c.name })),
  ];
  return (
    <Field name="invoiceClient">
      <FieldLabel className="mb-1 block text-xs font-medium">Client</FieldLabel>
      <Select
        items={options}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") {
            onChange(next);
          }
        }}
      >
        <SelectTrigger className="activo-focusable flex h-10 w-full items-center justify-between rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm">
          <SelectValue />
          <ChevronDown aria-hidden="true" className="h-4 w-4 text-[var(--text-secondary)]" />
        </SelectTrigger>
        <SelectContent className="z-50 max-h-60 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-lg">
          {options.map((opt) => (
            <SelectItem
              key={opt.value}
              value={opt.value}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm data-highlighted:bg-[var(--bg-subtle)]"
            >
              <span>{opt.label}</span>
              <SelectItemIndicator>
                <Check aria-hidden="true" className="h-4 w-4 text-[var(--accent-primary)]" />
              </SelectItemIndicator>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function DraftLineRow({
  line,
  currency,
  onChangeQty,
  onRemove,
}: {
  readonly line: DraftInvoiceLine;
  readonly currency: string;
  readonly onChangeQty: (qty: number) => void;
  readonly onRemove: () => void;
}) {
  const overStock = line.quantity > line.availableStock;
  return (
    <li className="space-y-1.5 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{line.itemName}</p>
          <p className="font-mono text-[var(--text-secondary)]">
            {formatMoneyCents(line.unitPriceCents, currency)} / {line.unit} ·{" "}
            {line.availableStock} avail
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Input
            aria-label={`Quantity for ${line.itemName}`}
            type="number"
            inputMode="numeric"
            autoComplete="off"
            min="1"
            max={line.availableStock}
            value={String(line.quantity)}
            onValueChange={(v) => onChangeQty(Math.max(1, Number(v) || 1))}
            className="h-9 w-16 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-right font-mono text-base tabular-nums sm:h-8 sm:text-sm"
          />
          <Button
            aria-label={`Remove ${line.itemName}`}
            onClick={onRemove}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      {overStock && (
        <p className="font-medium text-[var(--status-danger)]">
          Exceeds available stock ({line.availableStock} {line.unit}).
        </p>
      )}
    </li>
  );
}

export function LineItemsEditor({
  items,
  lines,
  currency,
  onAddLine,
  onChangeQty,
  onRemoveLine,
}: {
  readonly items: readonly ItemRecord[];
  readonly lines: readonly DraftInvoiceLine[];
  readonly currency: string;
  readonly onAddLine: (itemId: string) => void;
  readonly onChangeQty: (itemId: string, qty: number) => void;
  readonly onRemoveLine: (itemId: string) => void;
}) {
  const availableItems = items.filter(
    (item) => !item.archived && item.quantityOnHand > 0 && !lines.some((l) => l.itemId === item.id)
  );
  const [pickerItemId, setPickerItemId] = useState<string>(availableItems[0]?.id ?? "");
  const selectedId = availableItems.some((i) => i.id === pickerItemId)
    ? pickerItemId
    : (availableItems[0]?.id ?? "");
  const pickerOptions = availableItems.map((i) => ({
    value: i.id,
    label: `${i.name} (${i.quantityOnHand} ${i.unit})`,
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <span className="mb-1 block text-xs font-medium">Add Item to Invoice</span>
          <Select
            items={pickerOptions}
            value={selectedId}
            onValueChange={(next) => {
              if (typeof next === "string") {
                setPickerItemId(next);
              }
            }}
            disabled={availableItems.length === 0}
          >
            <SelectTrigger
              aria-label="Select item to add"
              className="activo-focusable flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm disabled:opacity-50"
            >
              <SelectValue placeholder="No items with stock available" />
              <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
            </SelectTrigger>
            <SelectContent className="z-50 max-h-60 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-lg">
              {pickerOptions.map((opt) => (
                <SelectItem
                  key={opt.value}
                  value={opt.value}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm data-highlighted:bg-[var(--bg-subtle)]"
                >
                  <span className="truncate">{opt.label}</span>
                  <SelectItemIndicator>
                    <Check aria-hidden="true" className="h-4 w-4 text-[var(--accent-primary)]" />
                  </SelectItemIndicator>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          disabled={selectedId.length === 0}
          onClick={() => onAddLine(selectedId)}
          className="activo-btn-secondary h-10 shrink-0 px-3"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>Add Line</span>
        </Button>
      </div>
      {lines.length > 0 && (
        <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
          {lines.map((line) => (
            <DraftLineRow
              key={line.itemId}
              line={line}
              currency={currency}
              onChangeQty={(qty) => onChangeQty(line.itemId, qty)}
              onRemove={() => onRemoveLine(line.itemId)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export function TotalsSummaryBox({
  lines,
  discountCents,
  taxRateBps,
  currency,
}: {
  readonly lines: readonly DraftInvoiceLine[];
  readonly discountCents: number;
  readonly taxRateBps: number;
  readonly currency: string;
}) {
  const totals = useMemo(
    () =>
      calculateInvoiceTotals({
        lines: lines.map((l) => ({
          quantity: l.quantity,
          unitPriceCents: l.unitPriceCents,
        })),
        discountCents,
        taxRateBps,
      }),
    [lines, discountCents, taxRateBps]
  );

  return (
    <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3.5 font-mono text-xs tabular-nums">
      <div className="flex justify-between">
        <span className="text-[var(--text-secondary)]">Subtotal</span>
        <span>{formatMoneyCents(totals.subtotalCents, currency)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-[var(--text-secondary)]">Discount</span>
        <span>-{formatMoneyCents(totals.discountCents, currency)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-[var(--text-secondary)]">
          Tax ({(taxRateBps / 100).toFixed(2)}%)
        </span>
        <span>{formatMoneyCents(totals.taxCents, currency)}</span>
      </div>
      <div className="flex justify-between border-t border-[var(--border-strong)] pt-2 text-sm font-bold">
        <span>Total</span>
        <span>{formatMoneyCents(totals.totalCents, currency)}</span>
      </div>
    </div>
  );
}

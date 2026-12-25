"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Tabs, TabsList, TabsTab } from "@ui-sdk/react/tabs";
import { toast } from "@ui-sdk/react/toast";
import { X } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import {
  CogsPreviewBox,
  OpenLotsPreview,
  type StockMode,
} from "@/components/stock/stock-lots-preview";
import type { ItemRecord, StockLotRecord } from "@/lib/domain/inventory";
import { formatMoneyCents, parseMoneyToCents } from "@/lib/domain/money";
import { useInventory } from "@/lib/workspace/inventory-store";
import type { WorkspaceMutationResult } from "@/lib/workspace/types";

interface StockDrawerProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly item: ItemRecord;
  readonly openLots: readonly StockLotRecord[];
  readonly currency: string;
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-base tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:text-sm";

function createMutationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mut-${String(Date.now())}-${Math.floor(Math.random() * 100_000)}`;
}

interface StockFormDraft {
  readonly quantity: string;
  readonly unitCost: string;
  readonly reference: string;
  readonly note: string;
}

function StockMovementFields({
  mode,
  unit,
  currency,
  draft,
  needsUnitCost,
  onChange,
}: {
  readonly mode: StockMode;
  readonly unit: string;
  readonly currency: string;
  readonly draft: StockFormDraft;
  readonly needsUnitCost: boolean;
  readonly onChange: (key: keyof StockFormDraft, value: string) => void;
}) {
  return (
    <>
      <Field name="stockQuantity">
        <FieldLabel className="mb-1 block text-xs font-medium">
          {mode === "adjustment" ? `Quantity Delta (+/- ${unit})` : `Quantity (${unit})`}
        </FieldLabel>
          <Input
            type="number"
            inputMode="numeric"
            step="1"
            autoComplete="off"
            value={draft.quantity}
            onValueChange={(v) => onChange("quantity", v)}
            className={INPUT_CLASS}
          />
      </Field>

      {needsUnitCost && (
        <Field name="stockUnitCost">
          <FieldLabel className="mb-1 block text-xs font-medium">
            Unit Cost ({currency})
          </FieldLabel>
          <Input
            inputMode="decimal"
            autoComplete="off"
            value={draft.unitCost}
            onValueChange={(v) => onChange("unitCost", v)}
            placeholder="0.00…"
            className={INPUT_CLASS}
          />
        </Field>
      )}

      {mode === "in" && (
        <Field name="stockReference">
          <FieldLabel className="mb-1 block text-xs font-medium">
            Lot Reference / Supplier (optional)
          </FieldLabel>
          <Input
            autoComplete="off"
            value={draft.reference}
            onValueChange={(v) => onChange("reference", v)}
            placeholder="e.g. PO-2026-04…"
            className={INPUT_CLASS}
          />
        </Field>
      )}

      <Field name="stockNote">
        <FieldLabel className="mb-1 block text-xs font-medium">Note (optional)</FieldLabel>
        <Input
          autoComplete="off"
          value={draft.note}
          onValueChange={(v) => onChange("note", v)}
          placeholder="Reason for movement…"
          className={INPUT_CLASS}
        />
      </Field>
    </>
  );
}

interface StockActionHandlers {
  readonly recordStockIn: ReturnType<typeof useInventory>["recordStockIn"];
  readonly recordStockOut: ReturnType<typeof useInventory>["recordStockOut"];
  readonly recordAdjustment: ReturnType<typeof useInventory>["recordAdjustment"];
}

function submitMovementAction(
  handlers: StockActionHandlers,
  params: {
    readonly mode: StockMode;
    readonly itemId: string;
    readonly quantity: number;
    readonly unitCostCents: number;
    readonly reference: string;
    readonly note: string;
  }
): WorkspaceMutationResult {
  const clientMutationId = createMutationId();
  const note = params.note.trim() || undefined;
  switch (params.mode) {
    case "in":
      return handlers.recordStockIn({
        itemId: params.itemId,
        quantity: params.quantity,
        unitCostCents: params.unitCostCents,
        reference: params.reference.trim() || undefined,
        note,
        clientMutationId,
      });
    case "out":
      return handlers.recordStockOut({
        itemId: params.itemId,
        quantity: params.quantity,
        note,
        clientMutationId,
      });
    case "adjustment":
      return handlers.recordAdjustment({
        itemId: params.itemId,
        quantityDelta: params.quantity,
        unitCostCents: params.unitCostCents,
        note,
        clientMutationId,
      });
  }
}

function StockMovementForm({
  mode,
  item,
  openLots,
  currency,
  onSuccess,
}: {
  readonly mode: StockMode;
  readonly item: ItemRecord;
  readonly openLots: readonly StockLotRecord[];
  readonly currency: string;
  readonly onSuccess: () => void;
}) {
  const { recordStockIn, recordStockOut, recordAdjustment } = useInventory();
  const [draft, setDraft] = useState({
    quantity: "1",
    unitCost: "0.00",
    reference: "",
    note: "",
  });
  const [error, setError] = useState<string | null>(null);

  const needsUnitCost =
    mode === "in" || (mode === "adjustment" && Number(draft.quantity) > 0);

  function setField(key: keyof typeof draft, value: string): void {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError(null);
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const parsedQty = Number(draft.quantity);
    if (!Number.isInteger(parsedQty) || parsedQty === 0) {
      setError("Enter a valid non-zero whole number quantity.");
      return;
    }
    const costResult = parseMoneyToCents(draft.unitCost);
    if (needsUnitCost && !costResult.ok) {
      setError("Enter a valid non-negative unit cost.");
      return;
    }
    const outcome = submitMovementAction(
      { recordStockIn, recordStockOut, recordAdjustment },
      {
        mode,
        itemId: item.id,
        quantity: parsedQty,
        unitCostCents: costResult.ok ? costResult.cents : 0,
        reference: draft.reference,
        note: draft.note,
      }
    );
    if (!outcome.ok) {
      setError(outcome.error);
      return;
    }
    toast.success("Stock movement recorded.");
    onSuccess();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      <StockMovementFields
        mode={mode}
        unit={item.unit}
        currency={currency}
        draft={draft}
        needsUnitCost={needsUnitCost}
        onChange={setField}
      />

      <CogsPreviewBox
        mode={mode}
        quantityText={draft.quantity}
        openLots={openLots}
        currency={currency}
      />

      {error !== null && (
        <p
          role="alert"
          className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
        >
          {error}
        </p>
      )}

      <Button type="submit" className="activo-btn-primary w-full">
        <span>Record Movement</span>
      </Button>
    </form>
  );
}

export function StockDrawer({
  open,
  onOpenChange,
  item,
  openLots,
  currency,
}: StockDrawerProps) {
  const [mode, setMode] = useState<StockMode>("in");

  return (
    <Drawer open={open} onOpenChange={onOpenChange} side="right">
      <DrawerBackdrop className="fixed inset-0 z-50 bg-black/45" />
      <DrawerContent className="fixed inset-y-0 right-0 z-50 flex w-[min(94vw,28rem)] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DrawerTitle className="text-lg font-semibold tracking-tight">
              {item.name}
            </DrawerTitle>
            <DrawerDescription className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              On hand: {item.quantityOnHand} {item.unit} · Value:{" "}
              {formatMoneyCents(item.fifoValueCents, currency)}
            </DrawerDescription>
          </div>
          <DrawerClose
            aria-label="Close stock drawer"
            className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </DrawerClose>
        </div>

        <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-0.5">
          <Tabs
            value={mode}
            onValueChange={(next) => {
              if (next === "in" || next === "out" || next === "adjustment") {
                setMode(next);
              }
            }}
          >
            <TabsList
              aria-label="Stock movement type"
              className="grid grid-cols-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
            >
              <TabsTab
                value="in"
                className="activo-focusable rounded-lg py-1.5 text-xs font-medium text-[var(--text-secondary)] data-selected:bg-[var(--bg-surface)] data-selected:text-[var(--text-primary)]"
              >
                Stock In
              </TabsTab>
              <TabsTab
                value="out"
                className="activo-focusable rounded-lg py-1.5 text-xs font-medium text-[var(--text-secondary)] data-selected:bg-[var(--bg-surface)] data-selected:text-[var(--text-primary)]"
              >
                Stock Out
              </TabsTab>
              <TabsTab
                value="adjustment"
                className="activo-focusable rounded-lg py-1.5 text-xs font-medium text-[var(--text-secondary)] data-selected:bg-[var(--bg-surface)] data-selected:text-[var(--text-primary)]"
              >
                Adjustment
              </TabsTab>
            </TabsList>
          </Tabs>

          <StockMovementForm
            mode={mode}
            item={item}
            openLots={openLots}
            currency={currency}
            onSuccess={() => onOpenChange(false)}
          />

          <OpenLotsPreview lots={openLots} unit={item.unit} currency={currency} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

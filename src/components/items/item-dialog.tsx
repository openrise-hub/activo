"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { X } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import {
  COMMON_UNITS,
  validateItemInput,
  type ItemFieldErrors,
  type ItemRecord,
  type ValidatedItemPayload,
} from "@/lib/domain/inventory";
import { formatCentsForInput } from "@/lib/domain/money";

interface ItemDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initialItem: ItemRecord | null;
  readonly defaultThreshold: number;
  readonly currency: string;
  readonly onSave: (payload: ValidatedItemPayload) => string | null;
}

interface ItemDraft {
  readonly name: string;
  readonly sku: string;
  readonly category: string;
  readonly unit: string;
  readonly salePrice: string;
  readonly lowStockThreshold: string;
  readonly notes: string;
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:text-sm";

function buildDraft(item: ItemRecord | null, defaultThreshold: number): ItemDraft {
  if (item === null) {
    return {
      name: "",
      sku: "",
      category: "General",
      unit: "unit",
      salePrice: "0.00",
      lowStockThreshold: String(defaultThreshold),
      notes: "",
    };
  }
  return {
    name: item.name,
    sku: item.sku ?? "",
    category: item.category,
    unit: item.unit,
    salePrice: formatCentsForInput(item.salePriceCents),
    lowStockThreshold: String(item.lowStockThreshold),
    notes: item.notes ?? "",
  };
}

function ItemIdentityFields({
  draft,
  errors,
  onChange,
}: {
  readonly draft: ItemDraft;
  readonly errors: ItemFieldErrors;
  readonly onChange: <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => void;
}) {
  return (
    <>
      <Field
        name="itemName"
        {...(errors.name !== undefined ? { invalid: true } : {})}
        className="sm:col-span-2"
      >
        <FieldLabel className="mb-1 block text-xs font-medium">Item Name</FieldLabel>
        <Input
          value={draft.name}
          onValueChange={(value) => onChange("name", value)}
          placeholder="e.g. Black Beans 1kg…"
          required
          className={INPUT_CLASS}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => errors.name ?? ""}
        </FieldError>
      </Field>

      <Field name="itemSku">
        <FieldLabel className="mb-1 block text-xs font-medium">SKU (optional)</FieldLabel>
        <Input
          value={draft.sku}
          onValueChange={(value) => onChange("sku", value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. GRN-001…"
          className={`${INPUT_CLASS} font-mono`}
        />
      </Field>

      <Field
        name="itemCategory"
        {...(errors.category !== undefined ? { invalid: true } : {})}
      >
        <FieldLabel className="mb-1 block text-xs font-medium">Category</FieldLabel>
        <Input
          value={draft.category}
          onValueChange={(value) => onChange("category", value)}
          placeholder="e.g. Grains…"
          required
          className={INPUT_CLASS}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => errors.category ?? ""}
        </FieldError>
      </Field>
    </>
  );
}

function ItemPricingFields({
  draft,
  errors,
  currency,
  onChange,
}: {
  readonly draft: ItemDraft;
  readonly errors: ItemFieldErrors;
  readonly currency: string;
  readonly onChange: <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => void;
}) {
  return (
    <>
      <Field
        name="itemUnit"
        {...(errors.unit !== undefined ? { invalid: true } : {})}
      >
        <FieldLabel className="mb-1 block text-xs font-medium">Unit</FieldLabel>
        <Input
          list="activo-common-units"
          value={draft.unit}
          onValueChange={(value) => onChange("unit", value)}
          placeholder="unit, kg, L…"
          required
          className={INPUT_CLASS}
        />
        <datalist id="activo-common-units">
          {COMMON_UNITS.map((unit) => (
            <option key={unit} value={unit} />
          ))}
        </datalist>
      </Field>

      <Field
        name="itemSalePrice"
        {...(errors.salePrice !== undefined ? { invalid: true } : {})}
      >
        <FieldLabel className="mb-1 block text-xs font-medium">
          Sale Price ({currency})
        </FieldLabel>
        <Input
          inputMode="decimal"
          value={draft.salePrice}
          onValueChange={(value) => onChange("salePrice", value)}
          placeholder="0.00…"
          required
          className={`${INPUT_CLASS} tabular-nums`}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => errors.salePrice ?? ""}
        </FieldError>
      </Field>

      <Field
        name="itemThreshold"
        {...(errors.lowStockThreshold !== undefined ? { invalid: true } : {})}
      >
        <FieldLabel className="mb-1 block text-xs font-medium">
          Low-Stock Alert Threshold
        </FieldLabel>
        <Input
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={draft.lowStockThreshold}
          onValueChange={(value) => onChange("lowStockThreshold", value)}
          className={`${INPUT_CLASS} tabular-nums`}
        />
      </Field>

      <Field name="itemNotes" className="sm:col-span-2">
        <FieldLabel className="mb-1 block text-xs font-medium">Notes (optional)</FieldLabel>
        <Input
          value={draft.notes}
          onValueChange={(value) => onChange("notes", value)}
          autoComplete="off"
          placeholder="Supplier or storage note…"
          className={INPUT_CLASS}
        />
      </Field>
    </>
  );
}

export function ItemDialog({
  open,
  onOpenChange,
  initialItem,
  defaultThreshold,
  currency,
  onSave,
}: ItemDialogProps) {
  const [draft, setDraft] = useState<ItemDraft>(() =>
    buildDraft(initialItem, defaultThreshold)
  );
  const [fieldErrors, setFieldErrors] = useState<ItemFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  function updateField<K extends keyof ItemDraft>(key: K, value: ItemDraft[K]): void {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSubmitError(null);
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const checked = validateItemInput(draft);
    if (!checked.ok) {
      setFieldErrors(checked.fieldErrors);
      return;
    }
    const err = onSave(checked.value);
    if (err !== null) {
      setSubmitError(err);
      return;
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="fixed inset-0 z-50 bg-black/45" />
      <DialogContent className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(94vw,32rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <DialogTitle className="text-lg font-semibold tracking-tight">
            {initialItem === null ? "Add Item" : "Edit Item"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {initialItem === null ? "Create a new catalog item" : "Update item details"}
          </DialogDescription>
          <DialogClose
            aria-label="Close item dialog"
            className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <ItemIdentityFields
              draft={draft}
              errors={fieldErrors}
              onChange={updateField}
            />
            <ItemPricingFields
              draft={draft}
              errors={fieldErrors}
              currency={currency}
              onChange={updateField}
            />
          </div>
          {submitError !== null && (
            <p
              role="alert"
              className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
            >
              {submitError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <DialogClose className="activo-btn-secondary">Cancel</DialogClose>
            <Button type="submit" className="activo-btn-primary">
              <span>{initialItem === null ? "Create Item" : "Save Item"}</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

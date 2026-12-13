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
import { toast } from "@ui-sdk/react/toast";
import { X } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import {
  ClientPicker,
  LineItemsEditor,
  TotalsSummaryBox,
  WALK_IN_VALUE,
} from "@/components/invoices/invoice-line-editor";
import {
  validateInvoiceDraft,
  type ClientRecord,
  type DraftInvoiceLine,
} from "@/lib/domain/billing";
import type { ItemRecord } from "@/lib/domain/inventory";
import { parseMoneyToCents } from "@/lib/domain/money";
import { useBilling } from "@/lib/workspace/billing-store";

interface CreateInvoiceDrawerProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly items: readonly ItemRecord[];
  readonly clients: readonly ClientRecord[];
  readonly currency: string;
  readonly defaultTaxRateBps: number;
}

function createMutationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `inv-${String(Date.now())}-${Math.floor(Math.random() * 100_000)}`;
}

function InvoiceExtrasFields({
  currency,
  discountText,
  notes,
  onDiscount,
  onNotes,
}: {
  readonly currency: string;
  readonly discountText: string;
  readonly notes: string;
  readonly onDiscount: (value: string) => void;
  readonly onNotes: (value: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field name="invoiceDiscount">
        <FieldLabel className="mb-1 block text-xs font-medium">
          Discount ({currency})
        </FieldLabel>
        <Input
          inputMode="decimal"
          value={discountText}
          onValueChange={onDiscount}
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums"
        />
      </Field>
      <Field name="invoiceNotes">
        <FieldLabel className="mb-1 block text-xs font-medium">
          Receipt Note (optional)
        </FieldLabel>
        <Input
          value={notes}
          onValueChange={onNotes}
          placeholder="Thank you…"
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
        />
      </Field>
    </div>
  );
}

function buildIssuePayload(params: {
  readonly client: ClientRecord | undefined;
  readonly currency: string;
  readonly taxRateBps: number;
  readonly discountCents: number;
  readonly notes: string;
  readonly lines: readonly DraftInvoiceLine[];
}) {
  return {
    clientId: params.client?.id,
    clientNameSnapshot: params.client?.name ?? "Walk-in Customer",
    currency: params.currency,
    taxRateBps: params.taxRateBps,
    discountCents: params.discountCents,
    notes: params.notes.trim() || undefined,
    clientMutationId: createMutationId(),
    lines: params.lines.map((l) => ({
      itemId: l.itemId,
      itemNameSnapshot: l.itemName,
      unitSnapshot: l.unit,
      quantity: l.quantity,
      unitPriceCents: l.unitPriceCents,
    })),
  };
}

function toDraftLine(item: ItemRecord): DraftInvoiceLine {
  return {
    itemId: item.id,
    itemName: item.name,
    unit: item.unit,
    quantity: 1,
    availableStock: item.quantityOnHand,
    unitPriceCents: item.salePriceCents,
  };
}

function CreateInvoiceForm({
  items,
  clients,
  currency,
  defaultTaxRateBps,
  onIssued,
}: {
  readonly items: readonly ItemRecord[];
  readonly clients: readonly ClientRecord[];
  readonly currency: string;
  readonly defaultTaxRateBps: number;
  readonly onIssued: () => void;
}) {
  const { issueInvoice } = useBilling();
  const [clientId, setClientId] = useState(WALK_IN_VALUE);
  const [lines, setLines] = useState<readonly DraftInvoiceLine[]>([]);
  const [discountText, setDiscountText] = useState("0.00");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const parsedDiscount = parseMoneyToCents(discountText);
  const discountCents = parsedDiscount.ok ? parsedDiscount.cents : 0;

  function handleAddLine(itemId: string): void {
    const item = items.find((i) => i.id === itemId);
    if (item !== undefined) {
      setLines((prev) => [...prev, toDraftLine(item)]);
      setError(null);
    }
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const check = validateInvoiceDraft({ lines, discountCents, taxRateBps: defaultTaxRateBps });
    if (!check.ok) {
      setError(check.error);
      return;
    }
    const client = clients.find((c) => c.id === clientId);
    const result = issueInvoice(
      buildIssuePayload({ client, currency, taxRateBps: defaultTaxRateBps, discountCents, notes, lines })
    );
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success("Invoice issued and FIFO stock deducted.");
    onIssued();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-0.5"
      noValidate
    >
      <ClientPicker clients={clients.filter((c) => !c.archived)} value={clientId} onChange={setClientId} />
      <LineItemsEditor
        items={items}
        lines={lines}
        currency={currency}
        onAddLine={handleAddLine}
        onChangeQty={(id, qty) => setLines((prev) => prev.map((l) => (l.itemId === id ? { ...l, quantity: qty } : l)))}
        onRemoveLine={(id) => setLines((prev) => prev.filter((l) => l.itemId !== id))}
      />
      <InvoiceExtrasFields currency={currency} discountText={discountText} notes={notes} onDiscount={setDiscountText} onNotes={setNotes} />
      <TotalsSummaryBox lines={lines} discountCents={discountCents} taxRateBps={defaultTaxRateBps} currency={currency} />
      {error !== null && (
        <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]">
          {error}
        </p>
      )}
      <Button type="submit" className="activo-btn-primary mt-auto w-full">
        <span>Issue Invoice</span>
      </Button>
    </form>
  );
}

export function CreateInvoiceDrawer({
  open,
  onOpenChange,
  items,
  clients,
  currency,
  defaultTaxRateBps,
}: CreateInvoiceDrawerProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} side="right">
      <DrawerBackdrop className="fixed inset-0 z-50 bg-black/45" />
      <DrawerContent className="fixed inset-y-0 right-0 z-50 flex w-[min(96vw,30rem)] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DrawerTitle className="text-lg font-semibold tracking-tight">
              Create Invoice
            </DrawerTitle>
            <DrawerDescription className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Issuing atomically deducts oldest FIFO stock lots.
            </DrawerDescription>
          </div>
          <DrawerClose
            aria-label="Close invoice drawer"
            className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </DrawerClose>
        </div>
        <CreateInvoiceForm
          items={items}
          clients={clients}
          currency={currency}
          defaultTaxRateBps={defaultTaxRateBps}
          onIssued={() => onOpenChange(false)}
        />
      </DrawerContent>
    </Drawer>
  );
}

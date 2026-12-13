import {
  formatNextInvoiceNumber,
  type ClientRecord,
  type InvoiceLineRecord,
  type InvoiceRecord,
  type ValidatedClientPayload,
} from "@/lib/domain/billing";
import { buildVoidRestorationLot } from "@/lib/domain/fifo";
import { calculateInvoiceTotals, calculateLineTotalCents } from "@/lib/domain/money";
import {
  applyStockIn,
  applyStockOut,
  type PersistedInventoryState,
} from "./inventory-reducer";
import type { WorkspaceMutationResult } from "./types";

export interface PersistedBillingState {
  readonly clients: readonly ClientRecord[];
  readonly invoices: readonly InvoiceRecord[];
  readonly invoiceLines: readonly InvoiceLineRecord[];
}

export const BILLING_STORAGE_KEY = "activo.billing.v1";

export const EMPTY_BILLING_STATE: PersistedBillingState = {
  clients: [],
  invoices: [],
  invoiceLines: [],
};

export interface IssueInvoiceLineInput {
  readonly itemId: string;
  readonly itemNameSnapshot: string;
  readonly unitSnapshot: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export interface IssueInvoiceInput {
  readonly companyId: string;
  readonly clientId?: string | undefined;
  readonly clientNameSnapshot: string;
  readonly currency: string;
  readonly taxRateBps: number;
  readonly discountCents: number;
  readonly notes?: string | undefined;
  readonly clientMutationId?: string | undefined;
  readonly lines: readonly IssueInvoiceLineInput[];
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${String(Date.now())}_${Math.floor(Math.random() * 10_000)}`;
}

export function parsePersistedBilling(rawJson: string | null): PersistedBillingState {
  if (rawJson === null) {
    return EMPTY_BILLING_STATE;
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (typeof parsed !== "object" || parsed === null) {
      return EMPTY_BILLING_STATE;
    }
    const rec = parsed as Record<string, unknown>;
    return {
      clients: Array.isArray(rec.clients) ? (rec.clients as ClientRecord[]) : [],
      invoices: Array.isArray(rec.invoices) ? (rec.invoices as InvoiceRecord[]) : [],
      invoiceLines: Array.isArray(rec.invoiceLines)
        ? (rec.invoiceLines as InvoiceLineRecord[])
        : [],
    };
  } catch {
    return EMPTY_BILLING_STATE;
  }
}

export function applyCreateClient(
  state: PersistedBillingState,
  companyId: string,
  input: ValidatedClientPayload
): { readonly next: PersistedBillingState; readonly result: WorkspaceMutationResult } {
  const now = Date.now();
  const client: ClientRecord = {
    id: generateId("cli"),
    companyId,
    name: input.name,
    phone: input.phone,
    email: input.email,
    address: input.address,
    taxId: input.taxId,
    notes: input.notes,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  return {
    next: { ...state, clients: [...state.clients, client] },
    result: { ok: true, id: client.id },
  };
}

export function applyUpdateClient(
  state: PersistedBillingState,
  companyId: string,
  clientId: string,
  input: ValidatedClientPayload
): { readonly next: PersistedBillingState; readonly result: WorkspaceMutationResult } {
  if (!state.clients.some((c) => c.id === clientId && c.companyId === companyId)) {
    return { next: state, result: { ok: false, error: "Client was not found." } };
  }
  const clients = state.clients.map((c) =>
    c.id === clientId && c.companyId === companyId
      ? { ...c, ...input, updatedAt: Date.now() }
      : c
  );
  return { next: { ...state, clients }, result: { ok: true, id: clientId } };
}

export function applyToggleArchiveClient(
  state: PersistedBillingState,
  companyId: string,
  clientId: string,
  archived: boolean
): { readonly next: PersistedBillingState; readonly result: WorkspaceMutationResult } {
  if (!state.clients.some((c) => c.id === clientId && c.companyId === companyId)) {
    return { next: state, result: { ok: false, error: "Client was not found." } };
  }
  const clients = state.clients.map((c) =>
    c.id === clientId && c.companyId === companyId
      ? { ...c, archived, updatedAt: Date.now() }
      : c
  );
  return { next: { ...state, clients }, result: { ok: true, id: clientId } };
}

function deductInvoiceLines(
  inventory: PersistedInventoryState,
  params: {
    readonly companyId: string;
    readonly invoiceId: string;
    readonly invoiceNumber: string;
    readonly lines: readonly IssueInvoiceLineInput[];
  }
):
  | {
      readonly ok: true;
      readonly nextInventory: PersistedInventoryState;
      readonly createdLines: readonly InvoiceLineRecord[];
      readonly totalCogsCents: number;
    }
  | { readonly ok: false; readonly error: string } {
  let nextInventory = inventory;
  const createdLines: InvoiceLineRecord[] = [];
  let totalCogsCents = 0;

  for (const line of params.lines) {
    const out = applyStockOut(nextInventory, {
      companyId: params.companyId,
      itemId: line.itemId,
      quantity: line.quantity,
      movementType: "invoice_issue",
      invoiceId: params.invoiceId,
      note: `Invoice ${params.invoiceNumber}`,
    });
    if (!out.result.ok) {
      return { ok: false, error: out.result.error };
    }
    nextInventory = out.next;
    totalCogsCents += out.totalCostCents;
    createdLines.push({
      id: generateId("ln"),
      companyId: params.companyId,
      invoiceId: params.invoiceId,
      itemId: line.itemId,
      itemNameSnapshot: line.itemNameSnapshot,
      unitSnapshot: line.unitSnapshot,
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
      lineTotalCents: calculateLineTotalCents(line.quantity, line.unitPriceCents),
      lineCogsCents: out.totalCostCents,
    });
  }
  return { ok: true, nextInventory, createdLines, totalCogsCents };
}

export function applyIssueInvoice(
  billing: PersistedBillingState,
  inventory: PersistedInventoryState,
  input: IssueInvoiceInput
): {
  readonly billing: PersistedBillingState;
  readonly inventory: PersistedInventoryState;
  readonly result: WorkspaceMutationResult;
} {
  if (input.clientMutationId !== undefined && input.clientMutationId.length > 0) {
    const replay = billing.invoices.find(
      (inv) =>
        inv.companyId === input.companyId &&
        inv.clientMutationId === input.clientMutationId
    );
    if (replay !== undefined) {
      return { billing, inventory, result: { ok: true, id: replay.id } };
    }
  }
  if (input.lines.length === 0) {
    return {
      billing,
      inventory,
      result: { ok: false, error: "Invoice requires at least one line item." },
    };
  }

  const invoiceId = generateId("inv");
  const companyNumbers = billing.invoices
    .filter((inv) => inv.companyId === input.companyId)
    .map((inv) => inv.invoiceNumber);
  const invoiceNumber = formatNextInvoiceNumber(companyNumbers);
  const deduction = deductInvoiceLines(inventory, {
    companyId: input.companyId,
    invoiceId,
    invoiceNumber,
    lines: input.lines,
  });
  if (!deduction.ok) {
    return { billing, inventory, result: { ok: false, error: deduction.error } };
  }

  const now = Date.now();
  const totals = calculateInvoiceTotals({
    lines: input.lines,
    discountCents: input.discountCents,
    taxRateBps: input.taxRateBps,
  });
  const invoice: InvoiceRecord = {
    id: invoiceId,
    companyId: input.companyId,
    invoiceNumber,
    clientId: input.clientId,
    clientNameSnapshot: input.clientNameSnapshot.trim() || "Walk-in Customer",
    status: "issued",
    currency: input.currency,
    subtotalCents: totals.subtotalCents,
    taxRateBps: input.taxRateBps,
    taxCents: totals.taxCents,
    discountCents: totals.discountCents,
    totalCents: totals.totalCents,
    cogsCents: deduction.totalCogsCents,
    notes: input.notes,
    clientMutationId: input.clientMutationId,
    issuedAt: now,
    createdBy: "local-owner",
    createdAt: now,
  };

  return {
    billing: {
      ...billing,
      invoices: [invoice, ...billing.invoices],
      invoiceLines: [...billing.invoiceLines, ...deduction.createdLines],
    },
    inventory: deduction.nextInventory,
    result: { ok: true, id: invoiceId },
  };
}

export function applyMarkInvoicePaid(
  billing: PersistedBillingState,
  companyId: string,
  invoiceId: string
): { readonly next: PersistedBillingState; readonly result: WorkspaceMutationResult } {
  const target = billing.invoices.find(
    (inv) => inv.id === invoiceId && inv.companyId === companyId
  );
  if (target === undefined) {
    return { next: billing, result: { ok: false, error: "Invoice was not found." } };
  }
  if (target.status !== "issued") {
    return {
      next: billing,
      result: { ok: false, error: "Only issued invoices can be marked paid." },
    };
  }
  const now = Date.now();
  const invoices = billing.invoices.map((inv) =>
    inv.id === invoiceId ? { ...inv, status: "paid" as const, paidAt: now } : inv
  );
  return { next: { ...billing, invoices }, result: { ok: true, id: invoiceId } };
}

export function applyVoidInvoice(
  billing: PersistedBillingState,
  inventory: PersistedInventoryState,
  companyId: string,
  invoiceId: string
): {
  readonly billing: PersistedBillingState;
  readonly inventory: PersistedInventoryState;
  readonly result: WorkspaceMutationResult;
} {
  const target = billing.invoices.find(
    (inv) => inv.id === invoiceId && inv.companyId === companyId
  );
  if (target === undefined) {
    return { billing, inventory, result: { ok: false, error: "Invoice was not found." } };
  }
  if (target.status === "void") {
    return { billing, inventory, result: { ok: false, error: "Invoice is already voided." } };
  }

  const lines = billing.invoiceLines.filter(
    (line) => line.companyId === companyId && line.invoiceId === invoiceId
  );
  const now = Date.now();
  let nextInventory = inventory;

  for (const line of lines) {
    const restoration = buildVoidRestorationLot({
      quantity: line.quantity,
      totalCogsCents: line.lineCogsCents,
      voidedAt: now,
      invoiceNumber: target.invoiceNumber,
    });
    const inStep = applyStockIn(nextInventory, {
      companyId,
      itemId: line.itemId,
      quantity: restoration.quantityInitial,
      unitCostCents: restoration.unitCostCents,
      receivedAt: restoration.receivedAt,
      reference: restoration.reference,
      note: `Void ${target.invoiceNumber}`,
    });
    if (inStep.result.ok) {
      const createdId = inStep.result.id;
      nextInventory = {
        ...inStep.next,
        movements: inStep.next.movements.map((mov) =>
          mov.id === createdId
            ? { ...mov, type: "invoice_void" as const, invoiceId }
            : mov
        ),
      };
    }
  }

  const invoices = billing.invoices.map((inv) =>
    inv.id === invoiceId ? { ...inv, status: "void" as const } : inv
  );
  return {
    billing: { ...billing, invoices },
    inventory: nextInventory,
    result: { ok: true, id: invoiceId },
  };
}

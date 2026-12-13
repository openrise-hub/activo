import { consumeLotsFifo, summarizeLotsValuation, type FifoLot } from "@/lib/domain/fifo";
import type {
  ItemRecord,
  StockLotRecord,
  StockMovementRecord,
  StockMovementType,
  ValidatedItemPayload,
} from "@/lib/domain/inventory";
import { assertNonNegativeIntegerCents } from "@/lib/domain/money";
import type { WorkspaceMutationResult } from "./types";

export interface PersistedInventoryState {
  readonly items: readonly ItemRecord[];
  readonly lots: readonly StockLotRecord[];
  readonly movements: readonly StockMovementRecord[];
}

export const INVENTORY_STORAGE_KEY = "activo.inventory.v1";
export const EMPTY_INVENTORY_STATE: PersistedInventoryState = {
  items: [],
  lots: [],
  movements: [],
};

export interface StockInInput {
  readonly companyId: string;
  readonly itemId: string;
  readonly quantity: number;
  readonly unitCostCents: number;
  readonly receivedAt?: number | undefined;
  readonly reference?: string | undefined;
  readonly note?: string | undefined;
  readonly clientMutationId?: string | undefined;
}

export interface StockOutInput {
  readonly companyId: string;
  readonly itemId: string;
  readonly quantity: number;
  readonly note?: string | undefined;
  readonly clientMutationId?: string | undefined;
  readonly movementType?: Extract<StockMovementType, "out" | "adjustment" | "invoice_issue"> | undefined;
  readonly invoiceId?: string | undefined;
}

export interface StockAdjustmentInput {
  readonly companyId: string;
  readonly itemId: string;
  readonly quantityDelta: number;
  readonly unitCostCents?: number | undefined;
  readonly note?: string | undefined;
  readonly clientMutationId?: string | undefined;
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${String(Date.now())}_${Math.floor(Math.random() * 10_000)}`;
}

export function parsePersistedInventory(rawJson: string | null): PersistedInventoryState {
  if (rawJson === null) {
    return EMPTY_INVENTORY_STATE;
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (typeof parsed !== "object" || parsed === null) {
      return EMPTY_INVENTORY_STATE;
    }
    const rec = parsed as Record<string, unknown>;
    return {
      items: Array.isArray(rec.items) ? (rec.items as ItemRecord[]) : [],
      lots: Array.isArray(rec.lots) ? (rec.lots as StockLotRecord[]) : [],
      movements: Array.isArray(rec.movements) ? (rec.movements as StockMovementRecord[]) : [],
    };
  } catch {
    return EMPTY_INVENTORY_STATE;
  }
}

function findReplayMovement(
  state: PersistedInventoryState,
  companyId: string,
  clientMutationId: string | undefined
): StockMovementRecord | undefined {
  if (clientMutationId === undefined || clientMutationId.trim().length === 0) {
    return undefined;
  }
  return state.movements.find(
    (m) => m.companyId === companyId && m.clientMutationId === clientMutationId
  );
}

function toFifoLots(lots: readonly StockLotRecord[], companyId: string, itemId: string): FifoLot[] {
  return lots
    .filter((lot) => lot.companyId === companyId && lot.itemId === itemId)
    .map((lot) => ({
      id: lot.id,
      receivedAt: lot.receivedAt,
      quantityRemaining: lot.quantityRemaining,
      unitCostCents: lot.unitCostCents,
    }));
}

function recomputeItemValuation(
  items: readonly ItemRecord[],
  lots: readonly StockLotRecord[],
  companyId: string,
  itemId: string,
  now: number
): readonly ItemRecord[] {
  const summary = summarizeLotsValuation(toFifoLots(lots, companyId, itemId));
  return items.map((item) =>
    item.id === itemId && item.companyId === companyId
      ? { ...item, quantityOnHand: summary.quantityOnHand, fifoValueCents: summary.fifoValueCents, updatedAt: now }
      : item
  );
}

export function applyCreateItem(
  state: PersistedInventoryState,
  companyId: string,
  input: Omit<ValidatedItemPayload, "sku" | "notes"> & {
    readonly sku?: string | undefined;
    readonly notes?: string | undefined;
  }
): { readonly next: PersistedInventoryState; readonly result: WorkspaceMutationResult } {
  const now = Date.now();
  if (input.sku !== undefined && input.sku.length > 0) {
    const duplicate = state.items.some(
      (i) => i.companyId === companyId && i.sku?.toLowerCase() === input.sku?.toLowerCase()
    );
    if (duplicate) {
      return { next: state, result: { ok: false, error: "SKU already exists in this workspace." } };
    }
  }
  const item: ItemRecord = {
    id: generateId("itm"),
    companyId,
    sku: input.sku,
    name: input.name,
    category: input.category,
    unit: input.unit,
    salePriceCents: assertNonNegativeIntegerCents(input.salePriceCents, "salePriceCents"),
    lowStockThreshold: input.lowStockThreshold,
    quantityOnHand: 0,
    fifoValueCents: 0,
    notes: input.notes,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  return { next: { ...state, items: [...state.items, item] }, result: { ok: true, id: item.id } };
}

export function applyUpdateItem(
  state: PersistedInventoryState,
  companyId: string,
  itemId: string,
  input: ValidatedItemPayload
): { readonly next: PersistedInventoryState; readonly result: WorkspaceMutationResult } {
  if (!state.items.some((i) => i.id === itemId && i.companyId === companyId)) {
    return { next: state, result: { ok: false, error: "Item was not found." } };
  }
  const items = state.items.map((item) =>
    item.id === itemId && item.companyId === companyId ? { ...item, ...input, updatedAt: Date.now() } : item
  );
  return { next: { ...state, items }, result: { ok: true, id: itemId } };
}

export function applyToggleArchiveItem(
  state: PersistedInventoryState,
  companyId: string,
  itemId: string,
  archived: boolean
): { readonly next: PersistedInventoryState; readonly result: WorkspaceMutationResult } {
  if (!state.items.some((i) => i.id === itemId && i.companyId === companyId)) {
    return { next: state, result: { ok: false, error: "Item was not found." } };
  }
  const items = state.items.map((item) =>
    item.id === itemId && item.companyId === companyId ? { ...item, archived, updatedAt: Date.now() } : item
  );
  return { next: { ...state, items }, result: { ok: true, id: itemId } };
}

export function applyBulkImportItems(
  state: PersistedInventoryState,
  companyId: string,
  rows: readonly ValidatedItemPayload[]
): { readonly next: PersistedInventoryState; readonly importedCount: number } {
  let current = state;
  let importedCount = 0;
  for (const row of rows) {
    const step = applyCreateItem(current, companyId, row);
    if (step.result.ok) {
      current = step.next;
      importedCount += 1;
    }
  }
  return { next: current, importedCount };
}

export function applyStockIn(
  state: PersistedInventoryState,
  input: StockInInput
): { readonly next: PersistedInventoryState; readonly result: WorkspaceMutationResult } {
  const replay = findReplayMovement(state, input.companyId, input.clientMutationId);
  if (replay !== undefined) {
    return { next: state, result: { ok: true, id: replay.id } };
  }
  if (!state.items.some((e) => e.id === input.itemId && e.companyId === input.companyId)) {
    return { next: state, result: { ok: false, error: "Item was not found." } };
  }
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0) {
    return { next: state, result: { ok: false, error: "Quantity must be a positive whole number." } };
  }
  const unitCostCents = assertNonNegativeIntegerCents(input.unitCostCents, "unitCostCents");
  const now = input.receivedAt ?? Date.now();
  const lot: StockLotRecord = {
    id: generateId("lot"),
    companyId: input.companyId,
    itemId: input.itemId,
    quantityInitial: input.quantity,
    quantityRemaining: input.quantity,
    unitCostCents,
    receivedAt: now,
    reference: input.reference,
    createdBy: "local-owner",
  };
  const movement: StockMovementRecord = {
    id: generateId("mov"),
    companyId: input.companyId,
    itemId: input.itemId,
    type: "in",
    quantityDelta: input.quantity,
    unitCostCents,
    totalCostCents: input.quantity * unitCostCents,
    note: input.note ?? input.reference,
    clientMutationId: input.clientMutationId,
    createdBy: "local-owner",
    createdAt: now,
  };
  const lots = [...state.lots, lot];
  const items = recomputeItemValuation(state.items, lots, input.companyId, input.itemId, now);
  return {
    next: { items, lots, movements: [movement, ...state.movements] },
    result: { ok: true, id: movement.id },
  };
}

export function applyStockOut(
  state: PersistedInventoryState,
  input: StockOutInput
): {
  readonly next: PersistedInventoryState;
  readonly result: WorkspaceMutationResult;
  readonly totalCostCents: number;
} {
  const replay = findReplayMovement(state, input.companyId, input.clientMutationId);
  if (replay !== undefined) {
    return { next: state, result: { ok: true, id: replay.id }, totalCostCents: replay.totalCostCents };
  }
  if (!state.items.some((e) => e.id === input.itemId && e.companyId === input.companyId)) {
    return { next: state, result: { ok: false, error: "Item was not found." }, totalCostCents: 0 };
  }
  const fifo = consumeLotsFifo(toFifoLots(state.lots, input.companyId, input.itemId), input.quantity);
  if (!fifo.ok) {
    const error =
      fifo.reason === "insufficient_stock"
        ? `Insufficient stock: ${fifo.availableQuantity} available, ${fifo.requestedQuantity} requested.`
        : "Quantity must be a positive whole number.";
    return { next: state, result: { ok: false, error }, totalCostCents: 0 };
  }
  const remainingByLot = new Map(fifo.consumptions.map((c) => [c.lotId, c.quantityRemainingAfter]));
  const lots = state.lots.map((lot) => {
    const nextRemaining = remainingByLot.get(lot.id);
    return nextRemaining === undefined ? lot : { ...lot, quantityRemaining: nextRemaining };
  });
  const now = Date.now();
  const movement: StockMovementRecord = {
    id: generateId("mov"),
    companyId: input.companyId,
    itemId: input.itemId,
    type: input.movementType ?? "out",
    quantityDelta: -input.quantity,
    unitCostCents: Math.round(fifo.totalCostCents / input.quantity),
    totalCostCents: fifo.totalCostCents,
    invoiceId: input.invoiceId,
    note: input.note,
    clientMutationId: input.clientMutationId,
    createdBy: "local-owner",
    createdAt: now,
  };
  const items = recomputeItemValuation(state.items, lots, input.companyId, input.itemId, now);
  return {
    next: { items, lots, movements: [movement, ...state.movements] },
    result: { ok: true, id: movement.id },
    totalCostCents: fifo.totalCostCents,
  };
}

export function applyStockAdjustment(
  state: PersistedInventoryState,
  input: StockAdjustmentInput
): { readonly next: PersistedInventoryState; readonly result: WorkspaceMutationResult } {
  if (!Number.isSafeInteger(input.quantityDelta) || input.quantityDelta === 0) {
    return { next: state, result: { ok: false, error: "Adjustment must be a non-zero whole number." } };
  }
  if (input.quantityDelta > 0) {
    const res = applyStockIn(state, {
      companyId: input.companyId,
      itemId: input.itemId,
      quantity: input.quantityDelta,
      unitCostCents: input.unitCostCents ?? 0,
      note: input.note,
      clientMutationId: input.clientMutationId,
    });
    if (!res.result.ok) {
      return res;
    }
    const createdId = res.result.id;
    const movements = res.next.movements.map((m) =>
      m.id === createdId ? { ...m, type: "adjustment" as const } : m
    );
    return { next: { ...res.next, movements }, result: res.result };
  }
  const outRes = applyStockOut(state, {
    companyId: input.companyId,
    itemId: input.itemId,
    quantity: Math.abs(input.quantityDelta),
    note: input.note,
    clientMutationId: input.clientMutationId,
    movementType: "adjustment",
  });
  return { next: outRes.next, result: outRes.result };
}

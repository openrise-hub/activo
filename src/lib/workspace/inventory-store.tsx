"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type {
  ItemRecord,
  StockLotRecord,
  StockMovementRecord,
  ValidatedItemPayload,
} from "@/lib/domain/inventory";
import {
  applyBulkImportItems,
  applyCreateItem,
  applyStockAdjustment,
  applyStockIn,
  applyStockOut,
  applyToggleArchiveItem,
  applyUpdateItem,
  EMPTY_INVENTORY_STATE,
  INVENTORY_STORAGE_KEY,
  parsePersistedInventory,
  type PersistedInventoryState,
  type StockAdjustmentInput,
  type StockInInput,
  type StockOutInput,
} from "./inventory-reducer";
import { useWorkspace } from "./store";
import type { WorkspaceMutationResult } from "./types";

interface InventoryContextValue {
  readonly items: readonly ItemRecord[];
  readonly lots: readonly StockLotRecord[];
  readonly movements: readonly StockMovementRecord[];
  readonly createItem: (input: ValidatedItemPayload) => WorkspaceMutationResult;
  readonly updateItem: (
    itemId: string,
    input: ValidatedItemPayload
  ) => WorkspaceMutationResult;
  readonly setItemArchived: (
    itemId: string,
    archived: boolean
  ) => WorkspaceMutationResult;
  readonly bulkImportItems: (rows: readonly ValidatedItemPayload[]) => number;
  readonly recordStockIn: (
    input: Omit<StockInInput, "companyId">
  ) => WorkspaceMutationResult;
  readonly recordStockOut: (
    input: Omit<StockOutInput, "companyId">
  ) => WorkspaceMutationResult & { readonly totalCostCents?: number };
  readonly recordAdjustment: (
    input: Omit<StockAdjustmentInput, "companyId">
  ) => WorkspaceMutationResult;
  readonly restoreVoidLot: (
    itemId: string,
    quantity: number,
    unitCostCents: number,
    invoiceNumber: string,
    invoiceId: string
  ) => void;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: PersistedInventoryState = EMPTY_INVENTORY_STATE;

function emitInventoryChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeInventory(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === INVENTORY_STORAGE_KEY) {
      emitInventoryChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getClientInventory(): PersistedInventoryState {
  const raw = window.localStorage.getItem(INVENTORY_STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSnapshot = parsePersistedInventory(raw);
  }
  return cachedSnapshot;
}

function getServerInventory(): PersistedInventoryState {
  return EMPTY_INVENTORY_STATE;
}

function writeInventory(next: PersistedInventoryState): void {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedSnapshot = next;
  window.localStorage.setItem(INVENTORY_STORAGE_KEY, serialized);
  emitInventoryChange();
}

function commitStep(step: {
  readonly next: PersistedInventoryState;
  readonly result: WorkspaceMutationResult;
}): WorkspaceMutationResult {
  if (step.result.ok) {
    writeInventory(step.next);
  }
  return step.result;
}

function useItemMutations(companyId: string | null) {
  const createItem = useCallback(
    (input: ValidatedItemPayload): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitStep(applyCreateItem(getClientInventory(), companyId, input)),
    [companyId]
  );

  const updateItem = useCallback(
    (itemId: string, input: ValidatedItemPayload): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitStep(applyUpdateItem(getClientInventory(), companyId, itemId, input)),
    [companyId]
  );

  const setItemArchived = useCallback(
    (itemId: string, archived: boolean): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitStep(applyToggleArchiveItem(getClientInventory(), companyId, itemId, archived)),
    [companyId]
  );

  const bulkImportItems = useCallback(
    (rows: readonly ValidatedItemPayload[]): number => {
      if (companyId === null) {
        return 0;
      }
      const { next, importedCount } = applyBulkImportItems(
        getClientInventory(),
        companyId,
        rows
      );
      if (importedCount > 0) {
        writeInventory(next);
      }
      return importedCount;
    },
    [companyId]
  );

  return useMemo(
    () => ({ createItem, updateItem, setItemArchived, bulkImportItems }),
    [createItem, updateItem, setItemArchived, bulkImportItems]
  );
}

function useStockMutations(companyId: string | null) {
  const recordStockIn = useCallback(
    (input: Omit<StockInInput, "companyId">): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitStep(applyStockIn(getClientInventory(), { ...input, companyId })),
    [companyId]
  );

  const recordStockOut = useCallback(
    (
      input: Omit<StockOutInput, "companyId">
    ): WorkspaceMutationResult & { readonly totalCostCents?: number } => {
      if (companyId === null) {
        return { ok: false, error: "Select a workspace first." };
      }
      const step = applyStockOut(getClientInventory(), { ...input, companyId });
      if (step.result.ok) {
        writeInventory(step.next);
        return { ...step.result, totalCostCents: step.totalCostCents };
      }
      return step.result;
    },
    [companyId]
  );

  const recordAdjustment = useCallback(
    (input: Omit<StockAdjustmentInput, "companyId">): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitStep(applyStockAdjustment(getClientInventory(), { ...input, companyId })),
    [companyId]
  );

  const restoreVoidLot = useCallback(
    (
      itemId: string,
      quantity: number,
      unitCostCents: number,
      invoiceNumber: string,
      invoiceId: string
    ): void => {
      if (companyId === null) {
        return;
      }
      const step = applyStockIn(getClientInventory(), {
        companyId,
        itemId,
        quantity,
        unitCostCents,
        reference: `VOID:${invoiceNumber}`,
        note: `Voided invoice ${invoiceNumber}`,
      });
      if (step.result.ok) {
        const createdId = step.result.id;
        const movements = step.next.movements.map((mov) =>
          mov.id === createdId
            ? { ...mov, type: "invoice_void" as const, invoiceId }
            : mov
        );
        writeInventory({ ...step.next, movements });
      }
    },
    [companyId]
  );

  return useMemo(
    () => ({ recordStockIn, recordStockOut, recordAdjustment, restoreVoidLot }),
    [recordStockIn, recordStockOut, recordAdjustment, restoreVoidLot]
  );
}

export function InventoryProvider({ children }: { readonly children: ReactNode }) {
  const { activeCompany } = useWorkspace();
  const companyId = activeCompany?.id ?? null;
  const state = useSyncExternalStore(
    subscribeInventory,
    getClientInventory,
    getServerInventory
  );
  const itemActions = useItemMutations(companyId);
  const stockActions = useStockMutations(companyId);

  const items = useMemo(
    () => (companyId === null ? [] : state.items.filter((e) => e.companyId === companyId)),
    [companyId, state.items]
  );
  const lots = useMemo(
    () => (companyId === null ? [] : state.lots.filter((e) => e.companyId === companyId)),
    [companyId, state.lots]
  );
  const movements = useMemo(
    () => (companyId === null ? [] : state.movements.filter((e) => e.companyId === companyId)),
    [companyId, state.movements]
  );

  const value = useMemo<InventoryContextValue>(
    () => ({ items, lots, movements, ...itemActions, ...stockActions }),
    [items, lots, movements, itemActions, stockActions]
  );

  return (
    <InventoryContext.Provider value={value}>
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory(): InventoryContextValue {
  const ctx = useContext(InventoryContext);
  if (ctx === null) {
    throw new Error("useInventory must be used inside InventoryProvider.");
  }
  return ctx;
}

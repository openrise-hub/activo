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
  ClientRecord,
  InvoiceLineRecord,
  InvoiceRecord,
  ValidatedClientPayload,
} from "@/lib/domain/billing";
import {
  applyCreateClient,
  applyIssueInvoice,
  applyMarkInvoicePaid,
  applyToggleArchiveClient,
  applyUpdateClient,
  applyVoidInvoice,
  BILLING_STORAGE_KEY,
  EMPTY_BILLING_STATE,
  parsePersistedBilling,
  type IssueInvoiceInput,
  type PersistedBillingState,
} from "./billing-reducer";
import {
  INVENTORY_STORAGE_KEY,
  parsePersistedInventory,
} from "./inventory-reducer";
import { useWorkspace } from "./store";
import type { WorkspaceMutationResult } from "./types";

interface BillingContextValue {
  readonly clients: readonly ClientRecord[];
  readonly invoices: readonly InvoiceRecord[];
  readonly invoiceLines: readonly InvoiceLineRecord[];
  readonly createClient: (input: ValidatedClientPayload) => WorkspaceMutationResult;
  readonly updateClient: (
    clientId: string,
    input: ValidatedClientPayload
  ) => WorkspaceMutationResult;
  readonly setClientArchived: (
    clientId: string,
    archived: boolean
  ) => WorkspaceMutationResult;
  readonly issueInvoice: (
    input: Omit<IssueInvoiceInput, "companyId">
  ) => WorkspaceMutationResult;
  readonly markInvoicePaid: (invoiceId: string) => WorkspaceMutationResult;
  readonly voidInvoice: (invoiceId: string) => WorkspaceMutationResult;
}

const BillingContext = createContext<BillingContextValue | null>(null);
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: PersistedBillingState = EMPTY_BILLING_STATE;

function emitBillingChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeBilling(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === BILLING_STORAGE_KEY) {
      emitBillingChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getClientBilling(): PersistedBillingState {
  const raw = window.localStorage.getItem(BILLING_STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSnapshot = parsePersistedBilling(raw);
  }
  return cachedSnapshot;
}

function getServerBilling(): PersistedBillingState {
  return EMPTY_BILLING_STATE;
}

function writeBilling(next: PersistedBillingState): void {
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedSnapshot = next;
  window.localStorage.setItem(BILLING_STORAGE_KEY, serialized);
  emitBillingChange();
}

function syncInventoryStorage(nextInventoryJson: string): void {
  window.localStorage.setItem(INVENTORY_STORAGE_KEY, nextInventoryJson);
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: INVENTORY_STORAGE_KEY,
      newValue: nextInventoryJson,
    })
  );
}

function commitBillingStep(step: {
  readonly next: PersistedBillingState;
  readonly result: WorkspaceMutationResult;
}): WorkspaceMutationResult {
  if (step.result.ok) {
    writeBilling(step.next);
  }
  return step.result;
}

function useClientActions(companyId: string | null) {
  const createClient = useCallback(
    (input: ValidatedClientPayload): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitBillingStep(applyCreateClient(getClientBilling(), companyId, input)),
    [companyId]
  );
  const updateClient = useCallback(
    (clientId: string, input: ValidatedClientPayload): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitBillingStep(applyUpdateClient(getClientBilling(), companyId, clientId, input)),
    [companyId]
  );
  const setClientArchived = useCallback(
    (clientId: string, archived: boolean): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitBillingStep(applyToggleArchiveClient(getClientBilling(), companyId, clientId, archived)),
    [companyId]
  );
  return useMemo(
    () => ({ createClient, updateClient, setClientArchived }),
    [createClient, updateClient, setClientArchived]
  );
}

function useInvoiceActions(companyId: string | null) {
  const issueInvoice = useCallback(
    (input: Omit<IssueInvoiceInput, "companyId">): WorkspaceMutationResult => {
      if (companyId === null) {
        return { ok: false, error: "Select a workspace first." };
      }
      const currentInventory = parsePersistedInventory(
        window.localStorage.getItem(INVENTORY_STORAGE_KEY)
      );
      const step = applyIssueInvoice(getClientBilling(), currentInventory, {
        ...input,
        companyId,
      });
      if (step.result.ok) {
        syncInventoryStorage(JSON.stringify(step.inventory));
        writeBilling(step.billing);
      }
      return step.result;
    },
    [companyId]
  );

  const markInvoicePaid = useCallback(
    (invoiceId: string): WorkspaceMutationResult =>
      companyId === null
        ? { ok: false, error: "Select a workspace first." }
        : commitBillingStep(applyMarkInvoicePaid(getClientBilling(), companyId, invoiceId)),
    [companyId]
  );

  const voidInvoice = useCallback(
    (invoiceId: string): WorkspaceMutationResult => {
      if (companyId === null) {
        return { ok: false, error: "Select a workspace first." };
      }
      const currentInventory = parsePersistedInventory(
        window.localStorage.getItem(INVENTORY_STORAGE_KEY)
      );
      const step = applyVoidInvoice(
        getClientBilling(),
        currentInventory,
        companyId,
        invoiceId
      );
      if (step.result.ok) {
        syncInventoryStorage(JSON.stringify(step.inventory));
        writeBilling(step.billing);
      }
      return step.result;
    },
    [companyId]
  );

  return useMemo(
    () => ({ issueInvoice, markInvoicePaid, voidInvoice }),
    [issueInvoice, markInvoicePaid, voidInvoice]
  );
}

export function BillingProvider({ children }: { readonly children: ReactNode }) {
  const { activeCompany } = useWorkspace();
  const companyId = activeCompany?.id ?? null;
  const state = useSyncExternalStore(
    subscribeBilling,
    getClientBilling,
    getServerBilling
  );
  const clientActions = useClientActions(companyId);
  const invoiceActions = useInvoiceActions(companyId);

  const clients = useMemo(
    () => (companyId === null ? [] : state.clients.filter((c) => c.companyId === companyId)),
    [companyId, state.clients]
  );
  const invoices = useMemo(
    () => (companyId === null ? [] : state.invoices.filter((i) => i.companyId === companyId)),
    [companyId, state.invoices]
  );
  const invoiceLines = useMemo(
    () => (companyId === null ? [] : state.invoiceLines.filter((l) => l.companyId === companyId)),
    [companyId, state.invoiceLines]
  );

  const value = useMemo<BillingContextValue>(
    () => ({ clients, invoices, invoiceLines, ...clientActions, ...invoiceActions }),
    [clients, invoices, invoiceLines, clientActions, invoiceActions]
  );

  return (
    <BillingContext.Provider value={value}>{children}</BillingContext.Provider>
  );
}

export function useBilling(): BillingContextValue {
  const ctx = useContext(BillingContext);
  if (ctx === null) {
    throw new Error("useBilling must be used inside BillingProvider.");
  }
  return ctx;
}

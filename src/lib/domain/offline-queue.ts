export type OfflineMutationKind =
  | "stock_in"
  | "stock_out"
  | "stock_adjustment"
  | "issue_invoice"
  | "mark_invoice_paid";

export interface QueuedMutation {
  readonly clientMutationId: string;
  readonly companyId: string;
  readonly kind: OfflineMutationKind;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly attempts: number;
  readonly createdAt: number;
}

export interface OfflineStore {
  readonly putMutation: (mutation: QueuedMutation) => Promise<void>;
  readonly deleteMutation: (clientMutationId: string) => Promise<void>;
  readonly listMutations: () => Promise<readonly QueuedMutation[]>;
  readonly writeCache: (key: string, value: unknown) => Promise<void>;
  readonly readCache: (key: string) => Promise<unknown>;
}

export interface FlushOutboxSummary {
  readonly synced: number;
  readonly failed: number;
  readonly remaining: number;
}

const DB_NAME = "activo-offline-db";
const DB_VERSION = 1;
const STORE_OUTBOX = "outbox";
const STORE_CACHE = "cache";
const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 60_000;

export function computeBackoffMs(attempts: number): number {
  const safeAttempts = Math.max(0, Math.min(attempts, 10));
  return Math.min(BASE_BACKOFF_MS * 2 ** safeAttempts, MAX_BACKOFF_MS);
}

export function createMemoryOfflineStore(): OfflineStore {
  const outbox = new Map<string, QueuedMutation>();
  const cache = new Map<string, unknown>();

  return {
    putMutation: (mutation) => {
      outbox.set(mutation.clientMutationId, mutation);
      return Promise.resolve();
    },
    deleteMutation: (id) => {
      outbox.delete(id);
      return Promise.resolve();
    },
    listMutations: () =>
      Promise.resolve(
        Array.from(outbox.values()).sort((a, b) => a.createdAt - b.createdAt)
      ),
    writeCache: (key, value) => {
      cache.set(key, value);
      return Promise.resolve();
    },
    readCache: (key) => Promise.resolve(cache.get(key) ?? null),
  };
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        db.createObjectStore(STORE_OUTBOX, { keyPath: "clientMutationId" });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

function runIdbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

export function createIndexedDbOfflineStore(): OfflineStore {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return createMemoryOfflineStore();
  }

  return {
    putMutation: async (mutation) => {
      const db = await openOfflineDb();
      const tx = db.transaction(STORE_OUTBOX, "readwrite");
      await runIdbRequest(tx.objectStore(STORE_OUTBOX).put(mutation));
      db.close();
    },
    deleteMutation: async (id) => {
      const db = await openOfflineDb();
      const tx = db.transaction(STORE_OUTBOX, "readwrite");
      await runIdbRequest(tx.objectStore(STORE_OUTBOX).delete(id));
      db.close();
    },
    listMutations: async () => {
      const db = await openOfflineDb();
      const tx = db.transaction(STORE_OUTBOX, "readonly");
      const raw = await runIdbRequest<QueuedMutation[]>(
        tx.objectStore(STORE_OUTBOX).getAll() as IDBRequest<QueuedMutation[]>
      );
      db.close();
      return raw.sort((a, b) => a.createdAt - b.createdAt);
    },
    writeCache: async (key, value) => {
      const db = await openOfflineDb();
      const tx = db.transaction(STORE_CACHE, "readwrite");
      await runIdbRequest(tx.objectStore(STORE_CACHE).put({ key, value }));
      db.close();
    },
    readCache: async (key) => {
      const db = await openOfflineDb();
      const tx = db.transaction(STORE_CACHE, "readonly");
      const raw = await runIdbRequest<{ key: string; value: unknown } | undefined>(
        tx.objectStore(STORE_CACHE).get(key) as IDBRequest<
          { key: string; value: unknown } | undefined
        >
      );
      db.close();
      return raw?.value ?? null;
    },
  };
}

export async function enqueueOfflineMutation(
  store: OfflineStore,
  mutation: QueuedMutation
): Promise<void> {
  const existing = await store.listMutations();
  if (existing.some((entry) => entry.clientMutationId === mutation.clientMutationId)) {
    return;
  }
  await store.putMutation(mutation);
}

export async function flushOfflineOutbox(
  store: OfflineStore,
  executor: (mutation: QueuedMutation) => Promise<boolean>
): Promise<FlushOutboxSummary> {
  const pending = await store.listMutations();
  let synced = 0;
  let failed = 0;

  for (const mutation of pending) {
    try {
      const ok = await executor(mutation);
      if (ok) {
        await store.deleteMutation(mutation.clientMutationId);
        synced += 1;
      } else {
        await store.putMutation({ ...mutation, attempts: mutation.attempts + 1 });
        failed += 1;
      }
    } catch {
      await store.putMutation({ ...mutation, attempts: mutation.attempts + 1 });
      failed += 1;
    }
  }

  const remaining = (await store.listMutations()).length;
  return { synced, failed, remaining };
}

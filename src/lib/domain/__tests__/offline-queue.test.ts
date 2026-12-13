import { describe, expect, it, vi } from "vitest";
import {
  computeBackoffMs,
  createMemoryOfflineStore,
  enqueueOfflineMutation,
  flushOfflineOutbox,
  type QueuedMutation,
} from "../offline-queue";

describe("offline mutation outbox and backoff", () => {
  it("deduplicates queued mutations by clientMutationId", async () => {
    const store = createMemoryOfflineStore();
    const first: QueuedMutation = {
      clientMutationId: "mut-1",
      companyId: "co_1",
      kind: "stock_in",
      payload: { itemId: "i1", quantity: 5 },
      attempts: 0,
      createdAt: 1000,
    };

    await enqueueOfflineMutation(store, first);
    await enqueueOfflineMutation(store, first);
    const list = await store.listMutations();
    expect(list).toHaveLength(1);
  });

  it("flushes mutations on reconnect and retains failed entries with incremented attempts", async () => {
    const store = createMemoryOfflineStore();
    await enqueueOfflineMutation(store, {
      clientMutationId: "mut-ok",
      companyId: "co_1",
      kind: "stock_in",
      payload: {},
      attempts: 0,
      createdAt: 1000,
    });
    await enqueueOfflineMutation(store, {
      clientMutationId: "mut-fail",
      companyId: "co_1",
      kind: "issue_invoice",
      payload: {},
      attempts: 0,
      createdAt: 2000,
    });

    const executor = vi.fn((mutation: QueuedMutation) =>
      Promise.resolve(mutation.clientMutationId === "mut-ok")
    );
    const summary = await flushOfflineOutbox(store, executor);
    expect(summary).toEqual({ synced: 1, failed: 1, remaining: 1 });

    const remaining = await store.listMutations();
    expect(remaining[0]?.clientMutationId).toBe("mut-fail");
    expect(remaining[0]?.attempts).toBe(1);
  });

  it("caps exponential backoff delay", () => {
    expect(computeBackoffMs(0)).toBe(1000);
    expect(computeBackoffMs(1)).toBe(2000);
    expect(computeBackoffMs(2)).toBe(4000);
    expect(computeBackoffMs(10)).toBe(60_000);
  });
});

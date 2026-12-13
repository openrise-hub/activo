import { describe, expect, it } from "vitest";
import {
  applyCreateItem,
  applyStockAdjustment,
  applyStockIn,
  applyStockOut,
  EMPTY_INVENTORY_STATE,
} from "../inventory-reducer";

describe("inventory reducer FIFO lot math and idempotency", () => {
  it("tracks FIFO layers across Stock In, Stock Out, and enforces clientMutationId replay safety", () => {
    const created = applyCreateItem(EMPTY_INVENTORY_STATE, "co_1", {
      name: "White Rice 1kg",
      sku: "RC-1",
      category: "Grains",
      unit: "kg",
      salePriceCents: 300,
      lowStockThreshold: 5,
    });
    expect(created.result.ok).toBe(true);
    if (!created.result.ok) {
      return;
    }
    const itemId = created.result.id;

    const in1 = applyStockIn(created.next, {
      companyId: "co_1",
      itemId,
      quantity: 10,
      unitCostCents: 150,
      receivedAt: 1000,
      reference: "PO-1",
      clientMutationId: "mut-in-1",
    });
    expect(in1.result.ok).toBe(true);

    const replayIn1 = applyStockIn(in1.next, {
      companyId: "co_1",
      itemId,
      quantity: 10,
      unitCostCents: 150,
      receivedAt: 1000,
      reference: "PO-1",
      clientMutationId: "mut-in-1",
    });
    expect(replayIn1.result.ok).toBe(true);
    expect(replayIn1.next.items[0]?.quantityOnHand).toBe(10);
    expect(replayIn1.next.movements).toHaveLength(1);

    const in2 = applyStockIn(replayIn1.next, {
      companyId: "co_1",
      itemId,
      quantity: 5,
      unitCostCents: 200,
      receivedAt: 2000,
      reference: "PO-2",
      clientMutationId: "mut-in-2",
    });
    expect(in2.next.items[0]?.quantityOnHand).toBe(15);
    expect(in2.next.items[0]?.fifoValueCents).toBe(10 * 150 + 5 * 200);

    const out1 = applyStockOut(in2.next, {
      companyId: "co_1",
      itemId,
      quantity: 12,
      note: "Community distribution",
      clientMutationId: "mut-out-1",
    });
    expect(out1.result.ok).toBe(true);
    expect(out1.next.items[0]?.quantityOnHand).toBe(3);
    expect(out1.next.items[0]?.fifoValueCents).toBe(3 * 200);
    const outMovement = out1.next.movements.find(
      (m) => m.clientMutationId === "mut-out-1"
    );
    expect(outMovement?.totalCostCents).toBe(10 * 150 + 2 * 200);

    const replayOut1 = applyStockOut(out1.next, {
      companyId: "co_1",
      itemId,
      quantity: 12,
      note: "Community distribution",
      clientMutationId: "mut-out-1",
    });
    expect(replayOut1.result.ok).toBe(true);
    expect(replayOut1.next.items[0]?.quantityOnHand).toBe(3);

    const overOut = applyStockOut(replayOut1.next, {
      companyId: "co_1",
      itemId,
      quantity: 5,
      clientMutationId: "mut-out-over",
    });
    expect(overOut.result.ok).toBe(false);
    expect(overOut.next.items[0]?.quantityOnHand).toBe(3);

    const adjPlus = applyStockAdjustment(overOut.next, {
      companyId: "co_1",
      itemId,
      quantityDelta: 2,
      unitCostCents: 210,
      note: "Recount surplus",
      clientMutationId: "mut-adj-1",
    });
    expect(adjPlus.result.ok).toBe(true);
    expect(adjPlus.next.items[0]?.quantityOnHand).toBe(5);
    expect(adjPlus.next.items[0]?.fifoValueCents).toBe(3 * 200 + 2 * 210);
  });
});

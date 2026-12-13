import { describe, expect, it } from "vitest";
import {
  buildVoidRestorationLot,
  consumeLotsFifo,
  summarizeLotsValuation,
  type FifoLot,
} from "../fifo";

describe("FIFO lot valuation engine", () => {
  const sampleLots: readonly FifoLot[] = [
    { id: "lot-2", receivedAt: 2000, quantityRemaining: 5, unitCostCents: 300 },
    { id: "lot-1", receivedAt: 1000, quantityRemaining: 4, unitCostCents: 200 },
    { id: "lot-3", receivedAt: 3000, quantityRemaining: 0, unitCostCents: 999 },
  ];

  it("consumes oldest open lots first and calculates exact COGS", () => {
    const result = consumeLotsFifo(sampleLots, 6);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.totalCostCents).toBe(4 * 200 + 2 * 300);
    expect(result.consumptions).toEqual([
      {
        lotId: "lot-1",
        quantityConsumed: 4,
        quantityRemainingAfter: 0,
        unitCostCents: 200,
        costCents: 800,
      },
      {
        lotId: "lot-2",
        quantityConsumed: 2,
        quantityRemainingAfter: 3,
        unitCostCents: 300,
        costCents: 600,
      },
    ]);
  });

  it("returns typed insufficient stock error without partial consumption", () => {
    const result = consumeLotsFifo(sampleLots, 12);
    expect(result).toEqual({
      ok: false,
      reason: "insufficient_stock",
      availableQuantity: 9,
      requestedQuantity: 12,
    });
  });

  it("rejects non-positive or non-integer quantities", () => {
    expect(consumeLotsFifo(sampleLots, 0)).toEqual({
      ok: false,
      reason: "invalid_quantity",
    });
    expect(consumeLotsFifo(sampleLots, -3)).toEqual({
      ok: false,
      reason: "invalid_quantity",
    });
    expect(consumeLotsFifo(sampleLots, 1.5)).toEqual({
      ok: false,
      reason: "invalid_quantity",
    });
  });

  it("summarizes on-hand quantity, FIFO value, and weighted average cost", () => {
    const summary = summarizeLotsValuation(sampleLots);
    expect(summary).toEqual({
      quantityOnHand: 9,
      fifoValueCents: 4 * 200 + 5 * 300,
      weightedAverageCostCents: Math.round((4 * 200 + 5 * 300) / 9),
    });
    expect(summarizeLotsValuation([])).toEqual({
      quantityOnHand: 0,
      fifoValueCents: 0,
      weightedAverageCostCents: 0,
    });
  });

  it("builds a compensating restoration lot for voided invoice lines", () => {
    const lot = buildVoidRestorationLot({
      quantity: 3,
      totalCogsCents: 750,
      voidedAt: 5000,
      invoiceNumber: "INV-0004",
    });
    expect(lot).toEqual({
      quantityInitial: 3,
      quantityRemaining: 3,
      unitCostCents: 250,
      receivedAt: 5000,
      reference: "VOID:INV-0004",
    });
  });
});

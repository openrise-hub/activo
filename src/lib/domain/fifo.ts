import { assertNonNegativeIntegerCents, assertSafeIntegerCents } from "./money";

export interface FifoLot {
  readonly id: string;
  readonly receivedAt: number;
  readonly quantityRemaining: number;
  readonly unitCostCents: number;
}

export interface FifoLotConsumption {
  readonly lotId: string;
  readonly quantityConsumed: number;
  readonly quantityRemainingAfter: number;
  readonly unitCostCents: number;
  readonly costCents: number;
}

export type ConsumeFifoResult =
  | {
      readonly ok: true;
      readonly consumptions: readonly FifoLotConsumption[];
      readonly totalCostCents: number;
      readonly quantityConsumed: number;
    }
  | {
      readonly ok: false;
      readonly reason: "invalid_quantity";
    }
  | {
      readonly ok: false;
      readonly reason: "insufficient_stock";
      readonly availableQuantity: number;
      readonly requestedQuantity: number;
    };

export interface InventoryValuationSummary {
  readonly quantityOnHand: number;
  readonly fifoValueCents: number;
  readonly weightedAverageCostCents: number;
}

export interface VoidRestorationInput {
  readonly quantity: number;
  readonly totalCogsCents: number;
  readonly voidedAt: number;
  readonly invoiceNumber: string;
}

export interface RestorationLotPayload {
  readonly quantityInitial: number;
  readonly quantityRemaining: number;
  readonly unitCostCents: number;
  readonly receivedAt: number;
  readonly reference: string;
}

function sortOpenLots(lots: readonly FifoLot[]): FifoLot[] {
  return lots
    .filter((lot) => lot.quantityRemaining > 0)
    .sort((left, right) => {
      if (left.receivedAt !== right.receivedAt) {
        return left.receivedAt - right.receivedAt;
      }
      return left.id.localeCompare(right.id);
    });
}

export function consumeLotsFifo(
  lots: readonly FifoLot[],
  quantityToConsume: number
): ConsumeFifoResult {
  if (!Number.isSafeInteger(quantityToConsume) || quantityToConsume <= 0) {
    return { ok: false, reason: "invalid_quantity" };
  }
  const openLots = sortOpenLots(lots);
  const availableQuantity = openLots.reduce(
    (sum, lot) => sum + lot.quantityRemaining,
    0
  );
  if (availableQuantity < quantityToConsume) {
    return {
      ok: false,
      reason: "insufficient_stock",
      availableQuantity,
      requestedQuantity: quantityToConsume,
    };
  }
  const consumptions: FifoLotConsumption[] = [];
  let remainingToTake = quantityToConsume;
  let totalCostCents = 0;
  for (const lot of openLots) {
    if (remainingToTake <= 0) {
      break;
    }
    const unitCostCents = assertNonNegativeIntegerCents(
      lot.unitCostCents,
      "unitCostCents"
    );
    const taken = Math.min(lot.quantityRemaining, remainingToTake);
    const costCents = assertSafeIntegerCents(taken * unitCostCents, "costCents");
    consumptions.push({
      lotId: lot.id,
      quantityConsumed: taken,
      quantityRemainingAfter: lot.quantityRemaining - taken,
      unitCostCents,
      costCents,
    });
    totalCostCents = assertSafeIntegerCents(
      totalCostCents + costCents,
      "totalCostCents"
    );
    remainingToTake -= taken;
  }
  return {
    ok: true,
    consumptions,
    totalCostCents,
    quantityConsumed: quantityToConsume,
  };
}

export function summarizeLotsValuation(
  lots: readonly FifoLot[]
): InventoryValuationSummary {
  let quantityOnHand = 0;
  let fifoValueCents = 0;
  for (const lot of lots) {
    if (lot.quantityRemaining <= 0) {
      continue;
    }
    const unitCostCents = assertNonNegativeIntegerCents(
      lot.unitCostCents,
      "unitCostCents"
    );
    quantityOnHand += lot.quantityRemaining;
    fifoValueCents = assertSafeIntegerCents(
      fifoValueCents + lot.quantityRemaining * unitCostCents,
      "fifoValueCents"
    );
  }
  const weightedAverageCostCents =
    quantityOnHand === 0 ? 0 : Math.round(fifoValueCents / quantityOnHand);
  return {
    quantityOnHand,
    fifoValueCents,
    weightedAverageCostCents,
  };
}

export function buildVoidRestorationLot(
  input: VoidRestorationInput
): RestorationLotPayload {
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0) {
    throw new RangeError("quantity must be a positive integer");
  }
  const totalCogs = assertNonNegativeIntegerCents(
    input.totalCogsCents,
    "totalCogsCents"
  );
  const unitCostCents = Math.round(totalCogs / input.quantity);
  return {
    quantityInitial: input.quantity,
    quantityRemaining: input.quantity,
    unitCostCents,
    receivedAt: input.voidedAt,
    reference: `VOID:${input.invoiceNumber}`,
  };
}

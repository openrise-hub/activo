import { v, type GenericId } from "convex/values";
import { consumeLotsFifo, summarizeLotsValuation } from "../src/lib/domain/fifo";
import { assertNonNegativeIntegerCents } from "../src/lib/domain/money";
import {
  assertTenantDoc,
  requireCompanyMember,
  requireCompanyRole,
} from "./lib/rls";
import { createConvexRlsContext, mutation, query, type MutationCtx } from "./lib/server";

async function findIdempotentMovement(
  ctx: MutationCtx,
  companyId: GenericId<"companies">,
  clientMutationId: string | undefined
) {
  if (clientMutationId === undefined || clientMutationId.trim().length === 0) {
    return null;
  }
  return await ctx.db
    .query("stockMovements")
    .withIndex("by_mutation_id", (q) =>
      q.eq("companyId", companyId).eq("clientMutationId", clientMutationId)
    )
    .first();
}

async function syncItemValuation(
  ctx: MutationCtx,
  companyId: GenericId<"companies">,
  itemId: GenericId<"items">,
  now: number
): Promise<void> {
  const lots = await ctx.db
    .query("stockLots")
    .withIndex("by_item_fifo", (q) =>
      q.eq("companyId", companyId).eq("itemId", itemId)
    )
    .collect();
  const summary = summarizeLotsValuation(
    lots.map((lot) => ({
      id: lot._id,
      receivedAt: lot.receivedAt,
      quantityRemaining: lot.quantityRemaining,
      unitCostCents: lot.unitCostCents,
    }))
  );
  await ctx.db.patch(itemId, {
    quantityOnHand: summary.quantityOnHand,
    fifoValueCents: summary.fifoValueCents,
    updatedAt: now,
  });
}

async function consumeAndRecordOutgoing(
  ctx: MutationCtx,
  params: {
    readonly companyId: GenericId<"companies">;
    readonly itemId: GenericId<"items">;
    readonly quantity: number;
    readonly type: "out" | "adjustment";
    readonly note: string | undefined;
    readonly clientMutationId: string | undefined;
    readonly createdBy: string;
  }
) {
  const lots = await ctx.db
    .query("stockLots")
    .withIndex("by_item_fifo", (q) =>
      q.eq("companyId", params.companyId).eq("itemId", params.itemId)
    )
    .collect();
  const fifo = consumeLotsFifo(
    lots.map((lot) => ({
      id: lot._id,
      receivedAt: lot.receivedAt,
      quantityRemaining: lot.quantityRemaining,
      unitCostCents: lot.unitCostCents,
    })),
    params.quantity
  );
  if (!fifo.ok) {
    throw new Error(
      fifo.reason === "insufficient_stock"
        ? `Insufficient stock (${fifo.availableQuantity} available).`
        : "Quantity must be a positive integer."
    );
  }
  const lotLookup = new Map(lots.map((lot) => [String(lot._id), lot._id]));
  for (const consumption of fifo.consumptions) {
    const lotId = lotLookup.get(consumption.lotId);
    if (lotId !== undefined) {
      await ctx.db.patch(lotId, {
        quantityRemaining: consumption.quantityRemainingAfter,
      });
    }
  }
  const now = Date.now();
  const movementId = await ctx.db.insert("stockMovements", {
    companyId: params.companyId,
    itemId: params.itemId,
    type: params.type,
    quantityDelta: -params.quantity,
    unitCostCents: Math.round(fifo.totalCostCents / params.quantity),
    totalCostCents: fifo.totalCostCents,
    ...(params.note !== undefined ? { note: params.note.trim() } : {}),
    ...(params.clientMutationId !== undefined
      ? { clientMutationId: params.clientMutationId }
      : {}),
    createdBy: params.createdBy,
    createdAt: now,
  });
  await syncItemValuation(ctx, params.companyId, params.itemId, now);
  return movementId;
}

async function createLotAndMovement(
  ctx: MutationCtx,
  params: {
    readonly companyId: GenericId<"companies">;
    readonly itemId: GenericId<"items">;
    readonly quantity: number;
    readonly unitCostCents: number;
    readonly type: "in" | "adjustment";
    readonly reference: string | undefined;
    readonly note: string | undefined;
    readonly clientMutationId: string | undefined;
    readonly createdBy: string;
  }
) {
  const unitCostCents = assertNonNegativeIntegerCents(
    params.unitCostCents,
    "unitCostCents"
  );
  const now = Date.now();
  await ctx.db.insert("stockLots", {
    companyId: params.companyId,
    itemId: params.itemId,
    quantityInitial: params.quantity,
    quantityRemaining: params.quantity,
    unitCostCents,
    receivedAt: now,
    ...(params.reference !== undefined ? { reference: params.reference.trim() } : {}),
    createdBy: params.createdBy,
  });
  const movementId = await ctx.db.insert("stockMovements", {
    companyId: params.companyId,
    itemId: params.itemId,
    type: params.type,
    quantityDelta: params.quantity,
    unitCostCents,
    totalCostCents: params.quantity * unitCostCents,
    ...(params.note !== undefined ? { note: params.note.trim() } : {}),
    ...(params.clientMutationId !== undefined
      ? { clientMutationId: params.clientMutationId }
      : {}),
    createdBy: params.createdBy,
    createdAt: now,
  });
  await syncItemValuation(ctx, params.companyId, params.itemId, now);
  return movementId;
}

export const listItemLots = query({
  args: {
    companyId: v.id("companies"),
    itemId: v.id("items"),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);
    assertTenantDoc(await ctx.db.get(args.itemId), args.companyId, "item");

    const lots = await ctx.db
      .query("stockLots")
      .withIndex("by_item_fifo", (q) =>
        q.eq("companyId", args.companyId).eq("itemId", args.itemId)
      )
      .collect();
    return lots.filter((lot) => lot.quantityRemaining > 0);
  },
});

export const listMovements = query({
  args: {
    companyId: v.id("companies"),
    itemId: v.optional(v.id("items")),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    if (args.itemId !== undefined) {
      const targetItemId = args.itemId;
      assertTenantDoc(await ctx.db.get(targetItemId), args.companyId, "item");
      return await ctx.db
        .query("stockMovements")
        .withIndex("by_item_time", (q) =>
          q.eq("companyId", args.companyId).eq("itemId", targetItemId)
        )
        .order("desc")
        .take(200);
    }
    return await ctx.db
      .query("stockMovements")
      .withIndex("by_company_time", (q) => q.eq("companyId", args.companyId))
      .order("desc")
      .take(200);
  },
});

export const recordStockIn = mutation({
  args: {
    companyId: v.id("companies"),
    itemId: v.id("items"),
    quantity: v.number(),
    unitCostCents: v.number(),
    reference: v.optional(v.string()),
    note: v.optional(v.string()),
    clientMutationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    const access = await requireCompanyMember(rls, args.companyId);
    const replay = await findIdempotentMovement(ctx, args.companyId, args.clientMutationId);
    if (replay !== null) {
      return replay._id;
    }
    assertTenantDoc(await ctx.db.get(args.itemId), args.companyId, "item");
    if (!Number.isSafeInteger(args.quantity) || args.quantity <= 0) {
      throw new Error("Stock In quantity must be a positive integer.");
    }
    return await createLotAndMovement(ctx, {
      companyId: args.companyId,
      itemId: args.itemId,
      quantity: args.quantity,
      unitCostCents: args.unitCostCents,
      type: "in",
      reference: args.reference,
      note: args.note,
      clientMutationId: args.clientMutationId,
      createdBy: access.identity.subject,
    });
  },
});

export const recordStockOut = mutation({
  args: {
    companyId: v.id("companies"),
    itemId: v.id("items"),
    quantity: v.number(),
    note: v.optional(v.string()),
    clientMutationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    const access = await requireCompanyMember(rls, args.companyId);
    const replay = await findIdempotentMovement(ctx, args.companyId, args.clientMutationId);
    if (replay !== null) {
      return replay._id;
    }
    assertTenantDoc(await ctx.db.get(args.itemId), args.companyId, "item");
    return await consumeAndRecordOutgoing(ctx, {
      companyId: args.companyId,
      itemId: args.itemId,
      quantity: args.quantity,
      type: "out",
      note: args.note,
      clientMutationId: args.clientMutationId,
      createdBy: access.identity.subject,
    });
  },
});

export const recordAdjustment = mutation({
  args: {
    companyId: v.id("companies"),
    itemId: v.id("items"),
    quantityDelta: v.number(),
    unitCostCents: v.optional(v.number()),
    note: v.optional(v.string()),
    clientMutationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    const access = await requireCompanyRole(rls, args.companyId, "manager");
    const replay = await findIdempotentMovement(ctx, args.companyId, args.clientMutationId);
    if (replay !== null) {
      return replay._id;
    }
    assertTenantDoc(await ctx.db.get(args.itemId), args.companyId, "item");
    if (!Number.isSafeInteger(args.quantityDelta) || args.quantityDelta === 0) {
      throw new Error("Adjustment delta must be a non-zero integer.");
    }
    if (args.quantityDelta > 0) {
      return await createLotAndMovement(ctx, {
        companyId: args.companyId,
        itemId: args.itemId,
        quantity: args.quantityDelta,
        unitCostCents: args.unitCostCents ?? 0,
        type: "adjustment",
        reference: "ADJUSTMENT",
        note: args.note,
        clientMutationId: args.clientMutationId,
        createdBy: access.identity.subject,
      });
    }
    return await consumeAndRecordOutgoing(ctx, {
      companyId: args.companyId,
      itemId: args.itemId,
      quantity: Math.abs(args.quantityDelta),
      type: "adjustment",
      note: args.note,
      clientMutationId: args.clientMutationId,
      createdBy: access.identity.subject,
    });
  },
});

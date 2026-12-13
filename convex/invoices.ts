import { v, type GenericId } from "convex/values";
import { formatNextInvoiceNumber } from "../src/lib/domain/billing";
import {
  buildVoidRestorationLot,
  consumeLotsFifo,
  summarizeLotsValuation,
} from "../src/lib/domain/fifo";
import {
  calculateInvoiceTotals,
  calculateLineTotalCents,
} from "../src/lib/domain/money";
import {
  assertTenantDoc,
  requireCompanyMember,
  requireCompanyRole,
} from "./lib/rls";
import { createConvexRlsContext, mutation, query, type MutationCtx } from "./lib/server";

async function syncItemAfterInvoice(
  ctx: MutationCtx,
  companyId: GenericId<"companies">,
  itemId: GenericId<"items">,
  now: number
): Promise<void> {
  const lots = await ctx.db
    .query("stockLots")
    .withIndex("by_item_fifo", (q) => q.eq("companyId", companyId).eq("itemId", itemId))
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

async function deductLineFifo(
  ctx: MutationCtx,
  params: {
    readonly companyId: GenericId<"companies">;
    readonly invoiceId: GenericId<"invoices">;
    readonly invoiceNumber: string;
    readonly itemId: GenericId<"items">;
    readonly quantity: number;
    readonly createdBy: string;
    readonly now: number;
  }
): Promise<number> {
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
    throw new Error("Insufficient stock to issue invoice.");
  }
  const lookup = new Map(lots.map((lot) => [String(lot._id), lot._id]));
  for (const consumption of fifo.consumptions) {
    const lotId = lookup.get(consumption.lotId);
    if (lotId !== undefined) {
      await ctx.db.patch(lotId, {
        quantityRemaining: consumption.quantityRemainingAfter,
      });
    }
  }
  await ctx.db.insert("stockMovements", {
    companyId: params.companyId,
    itemId: params.itemId,
    type: "invoice_issue",
    quantityDelta: -params.quantity,
    unitCostCents: Math.round(fifo.totalCostCents / params.quantity),
    totalCostCents: fifo.totalCostCents,
    invoiceId: params.invoiceId,
    note: `Invoice ${params.invoiceNumber}`,
    createdBy: params.createdBy,
    createdAt: params.now,
  });
  await syncItemAfterInvoice(ctx, params.companyId, params.itemId, params.now);
  return fifo.totalCostCents;
}

export const listInvoices = query({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    const invoices = await ctx.db
      .query("invoices")
      .withIndex("by_company_time", (q) => q.eq("companyId", args.companyId))
      .order("desc")
      .take(200);

    const withLines = await Promise.all(
      invoices.map(async (invoice) => {
        const lines = await ctx.db
          .query("invoiceLines")
          .withIndex("by_invoice", (q) =>
            q.eq("companyId", args.companyId).eq("invoiceId", invoice._id)
          )
          .collect();
        return { invoice, lines };
      })
    );
    return withLines;
  },
});

async function findReplayInvoice(
  ctx: MutationCtx,
  companyId: GenericId<"companies">,
  clientMutationId: string | undefined
) {
  if (clientMutationId === undefined || clientMutationId.length === 0) {
    return null;
  }
  return await ctx.db
    .query("invoices")
    .withIndex("by_mutation_id", (q) =>
      q.eq("companyId", companyId).eq("clientMutationId", clientMutationId)
    )
    .first();
}

export const issueInvoice = mutation({
  args: {
    companyId: v.id("companies"),
    clientId: v.optional(v.id("clients")),
    clientNameSnapshot: v.string(),
    taxRateBps: v.number(),
    discountCents: v.number(),
    notes: v.optional(v.string()),
    clientMutationId: v.optional(v.string()),
    lines: v.array(
      v.object({
        itemId: v.id("items"),
        quantity: v.number(),
        unitPriceCents: v.number(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    const access = await requireCompanyMember(rls, args.companyId);
    const replay = await findReplayInvoice(ctx, args.companyId, args.clientMutationId);
    if (replay !== null) {
      return replay._id;
    }
    if (args.lines.length === 0) {
      throw new Error("Invoice must include at least one line item.");
    }
    const company = await ctx.db.get(args.companyId);
    if (company === null) {
      throw new Error("Workspace was not found.");
    }
    if (args.clientId !== undefined) {
      assertTenantDoc(await ctx.db.get(args.clientId), args.companyId, "client");
    }

    const existing = await ctx.db
      .query("invoices")
      .withIndex("by_company_time", (q) => q.eq("companyId", args.companyId))
      .collect();
    const invoiceNumber = formatNextInvoiceNumber(existing.map((i) => i.invoiceNumber));
    const totals = calculateInvoiceTotals({
      lines: args.lines,
      discountCents: args.discountCents,
      taxRateBps: args.taxRateBps,
    });
    const now = Date.now();

    const invoiceId = await ctx.db.insert("invoices", {
      companyId: args.companyId,
      invoiceNumber,
      ...(args.clientId !== undefined ? { clientId: args.clientId } : {}),
      clientNameSnapshot: args.clientNameSnapshot.trim() || "Walk-in Customer",
      status: "issued",
      currency: company.currency,
      subtotalCents: totals.subtotalCents,
      taxRateBps: args.taxRateBps,
      taxCents: totals.taxCents,
      discountCents: totals.discountCents,
      totalCents: totals.totalCents,
      cogsCents: 0,
      ...(args.notes !== undefined ? { notes: args.notes.trim() } : {}),
      ...(args.clientMutationId !== undefined
        ? { clientMutationId: args.clientMutationId }
        : {}),
      issuedAt: now,
      createdBy: access.identity.subject,
      createdAt: now,
    });

    let totalCogsCents = 0;
    for (const line of args.lines) {
      const item = assertTenantDoc(
        await ctx.db.get(line.itemId),
        args.companyId,
        "item"
      );
      const lineCogsCents = await deductLineFifo(ctx, {
        companyId: args.companyId,
        invoiceId,
        invoiceNumber,
        itemId: item._id,
        quantity: line.quantity,
        createdBy: access.identity.subject,
        now,
      });
      totalCogsCents += lineCogsCents;
      await ctx.db.insert("invoiceLines", {
        companyId: args.companyId,
        invoiceId,
        itemId: item._id,
        itemNameSnapshot: item.name,
        unitSnapshot: item.unit,
        quantity: line.quantity,
        unitPriceCents: line.unitPriceCents,
        lineTotalCents: calculateLineTotalCents(line.quantity, line.unitPriceCents),
        lineCogsCents,
      });
    }

    await ctx.db.patch(invoiceId, { cogsCents: totalCogsCents });
    return invoiceId;
  },
});

export const markInvoicePaid = mutation({
  args: {
    companyId: v.id("companies"),
    invoiceId: v.id("invoices"),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    const invoice = assertTenantDoc(
      await ctx.db.get(args.invoiceId),
      args.companyId,
      "invoice"
    );
    if (invoice.status !== "issued") {
      throw new Error("Only issued invoices can be marked as paid.");
    }
    await ctx.db.patch(invoice._id, {
      status: "paid",
      paidAt: Date.now(),
    });
    return invoice._id;
  },
});

export const voidInvoice = mutation({
  args: {
    companyId: v.id("companies"),
    invoiceId: v.id("invoices"),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    const access = await requireCompanyRole(rls, args.companyId, "manager");

    const invoice = assertTenantDoc(
      await ctx.db.get(args.invoiceId),
      args.companyId,
      "invoice"
    );
    if (invoice.status === "void") {
      throw new Error("Invoice is already voided.");
    }
    const lines = await ctx.db
      .query("invoiceLines")
      .withIndex("by_invoice", (q) =>
        q.eq("companyId", args.companyId).eq("invoiceId", invoice._id)
      )
      .collect();
    const now = Date.now();

    for (const line of lines) {
      const restoration = buildVoidRestorationLot({
        quantity: line.quantity,
        totalCogsCents: line.lineCogsCents,
        voidedAt: now,
        invoiceNumber: invoice.invoiceNumber,
      });
      await ctx.db.insert("stockLots", {
        companyId: args.companyId,
        itemId: line.itemId,
        quantityInitial: restoration.quantityInitial,
        quantityRemaining: restoration.quantityRemaining,
        unitCostCents: restoration.unitCostCents,
        receivedAt: restoration.receivedAt,
        reference: restoration.reference,
        createdBy: access.identity.subject,
      });
      await ctx.db.insert("stockMovements", {
        companyId: args.companyId,
        itemId: line.itemId,
        type: "invoice_void",
        quantityDelta: line.quantity,
        unitCostCents: restoration.unitCostCents,
        totalCostCents: line.lineCogsCents,
        invoiceId: invoice._id,
        note: `Void ${invoice.invoiceNumber}`,
        createdBy: access.identity.subject,
        createdAt: now,
      });
      await syncItemAfterInvoice(ctx, args.companyId, line.itemId, now);
    }

    await ctx.db.patch(invoice._id, { status: "void" });
    return invoice._id;
  },
});

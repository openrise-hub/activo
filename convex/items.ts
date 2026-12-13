import { v, type GenericId } from "convex/values";
import { assertNonNegativeIntegerCents } from "../src/lib/domain/money";
import {
  assertTenantDoc,
  requireCompanyMember,
  requireCompanyRole,
} from "./lib/rls";
import { createConvexRlsContext, mutation, query, type MutationCtx } from "./lib/server";

async function assertUniqueSku(
  ctx: MutationCtx,
  companyId: GenericId<"companies">,
  sku: string | undefined
): Promise<void> {
  if (sku === undefined || sku.length === 0) {
    return;
  }
  const existing = await ctx.db
    .query("items")
    .withIndex("by_company_sku", (q) => q.eq("companyId", companyId).eq("sku", sku))
    .first();
  if (existing !== null) {
    throw new Error("SKU already exists in this workspace.");
  }
}

function normalizeOptional(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  return trimmed !== undefined && trimmed.length > 0 ? trimmed : undefined;
}

export const listItems = query({
  args: {
    companyId: v.id("companies"),
    includeArchived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    if (args.includeArchived === true) {
      return await ctx.db
        .query("items")
        .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
        .collect();
    }
    return await ctx.db
      .query("items")
      .withIndex("by_company_archived", (q) =>
        q.eq("companyId", args.companyId).eq("archived", false)
      )
      .collect();
  },
});

export const createItem = mutation({
  args: {
    companyId: v.id("companies"),
    sku: v.optional(v.string()),
    name: v.string(),
    category: v.string(),
    unit: v.string(),
    salePriceCents: v.number(),
    lowStockThreshold: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    const name = args.name.trim();
    if (name.length < 2) {
      throw new Error("Item name must be at least 2 characters.");
    }
    const salePriceCents = assertNonNegativeIntegerCents(
      args.salePriceCents,
      "salePriceCents"
    );
    const sku = normalizeOptional(args.sku);
    const notes = normalizeOptional(args.notes);
    await assertUniqueSku(ctx, args.companyId, sku);

    const now = Date.now();
    return await ctx.db.insert("items", {
      companyId: args.companyId,
      ...(sku !== undefined ? { sku } : {}),
      name,
      category: args.category.trim() || "General",
      unit: args.unit.trim() || "unit",
      salePriceCents,
      lowStockThreshold: Math.max(0, Math.trunc(args.lowStockThreshold)),
      quantityOnHand: 0,
      fifoValueCents: 0,
      ...(notes !== undefined ? { notes } : {}),
      archived: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateItem = mutation({
  args: {
    companyId: v.id("companies"),
    itemId: v.id("items"),
    sku: v.optional(v.string()),
    name: v.string(),
    category: v.string(),
    unit: v.string(),
    salePriceCents: v.number(),
    lowStockThreshold: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    const target = assertTenantDoc(
      await ctx.db.get(args.itemId),
      args.companyId,
      "item"
    );
    const name = args.name.trim();
    if (name.length < 2) {
      throw new Error("Item name must be at least 2 characters.");
    }
    const salePriceCents = assertNonNegativeIntegerCents(
      args.salePriceCents,
      "salePriceCents"
    );
    const sku = normalizeOptional(args.sku);

    await ctx.db.patch(target._id, {
      ...(sku !== undefined ? { sku } : {}),
      name,
      category: args.category.trim() || "General",
      unit: args.unit.trim() || "unit",
      salePriceCents,
      lowStockThreshold: Math.max(0, Math.trunc(args.lowStockThreshold)),
      ...(args.notes !== undefined ? { notes: args.notes.trim() } : {}),
      updatedAt: Date.now(),
    });
    return target._id;
  },
});

export const setItemArchived = mutation({
  args: {
    companyId: v.id("companies"),
    itemId: v.id("items"),
    archived: v.boolean(),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyRole(rls, args.companyId, "manager");

    const target = assertTenantDoc(
      await ctx.db.get(args.itemId),
      args.companyId,
      "item"
    );
    await ctx.db.patch(target._id, {
      archived: args.archived,
      updatedAt: Date.now(),
    });
    return target._id;
  },
});

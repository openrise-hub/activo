import { v } from "convex/values";
import {
  assertTenantDoc,
  requireCompanyMember,
  requireCompanyRole,
} from "./lib/rls";
import { createConvexRlsContext, mutation, query } from "./lib/server";

function normalizeOptional(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  return trimmed !== undefined && trimmed.length > 0 ? trimmed : undefined;
}

export const listClients = query({
  args: {
    companyId: v.id("companies"),
    includeArchived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    if (args.includeArchived === true) {
      return await ctx.db
        .query("clients")
        .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
        .collect();
    }
    return await ctx.db
      .query("clients")
      .withIndex("by_company_archived", (q) =>
        q.eq("companyId", args.companyId).eq("archived", false)
      )
      .collect();
  },
});

export const createClient = mutation({
  args: {
    companyId: v.id("companies"),
    name: v.string(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    taxId: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    const name = args.name.trim();
    if (name.length < 2) {
      throw new Error("Client name must be at least 2 characters.");
    }
    const phone = normalizeOptional(args.phone);
    const email = normalizeOptional(args.email)?.toLowerCase();
    const address = normalizeOptional(args.address);
    const taxId = normalizeOptional(args.taxId);
    const notes = normalizeOptional(args.notes);
    const now = Date.now();

    return await ctx.db.insert("clients", {
      companyId: args.companyId,
      name,
      ...(phone !== undefined ? { phone } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(address !== undefined ? { address } : {}),
      ...(taxId !== undefined ? { taxId } : {}),
      ...(notes !== undefined ? { notes } : {}),
      archived: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateClient = mutation({
  args: {
    companyId: v.id("companies"),
    clientId: v.id("clients"),
    name: v.string(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    taxId: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyMember(rls, args.companyId);

    const target = assertTenantDoc(
      await ctx.db.get(args.clientId),
      args.companyId,
      "client"
    );
    const name = args.name.trim();
    if (name.length < 2) {
      throw new Error("Client name must be at least 2 characters.");
    }

    await ctx.db.patch(target._id, {
      name,
      ...(args.phone !== undefined ? { phone: args.phone.trim() } : {}),
      ...(args.email !== undefined ? { email: args.email.trim().toLowerCase() } : {}),
      ...(args.address !== undefined ? { address: args.address.trim() } : {}),
      ...(args.taxId !== undefined ? { taxId: args.taxId.trim() } : {}),
      ...(args.notes !== undefined ? { notes: args.notes.trim() } : {}),
      updatedAt: Date.now(),
    });
    return target._id;
  },
});

export const setClientArchived = mutation({
  args: {
    companyId: v.id("companies"),
    clientId: v.id("clients"),
    archived: v.boolean(),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyRole(rls, args.companyId, "manager");

    const target = assertTenantDoc(
      await ctx.db.get(args.clientId),
      args.companyId,
      "client"
    );
    await ctx.db.patch(target._id, {
      archived: args.archived,
      updatedAt: Date.now(),
    });
    return target._id;
  },
});

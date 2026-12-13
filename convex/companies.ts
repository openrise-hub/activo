import { v } from "convex/values";
import { canModifyMemberRole, slugifyCompanyName } from "../src/lib/domain/company";
import {
  assertTenantDoc,
  requireCompanyMember,
  requireCompanyRole,
  requireIdentity,
  TenantAccessError,
} from "./lib/rls";
import { createConvexRlsContext, mutation, query } from "./lib/server";
import { memberRoleValidator } from "./schema";

function assertValidTaxAndThreshold(taxRateBps: number, lowStockThreshold: number): void {
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10_000) {
    throw new Error("defaultTaxRateBps must be an integer between 0 and 10000.");
  }
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    throw new Error("defaultLowStockThreshold must be a non-negative integer.");
  }
}

export const listForUser = query({
  args: {},
  handler: async (ctx) => {
    const rls = createConvexRlsContext(ctx);
    const identity = await requireIdentity(rls);
    const memberships = await ctx.db
      .query("companyMembers")
      .withIndex("by_user", (q) => q.eq("userId", identity.subject))
      .collect();

    const companies = await Promise.all(
      memberships.map(async (membership) => {
        const company = await ctx.db.get(membership.companyId);
        if (company === null) {
          return null;
        }
        return {
          ...company,
          role: membership.role,
        };
      })
    );

    return companies.filter((entry) => entry !== null);
  },
});

export const getCompany = query({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    const access = await requireCompanyMember(rls, args.companyId);
    const company = await ctx.db.get(args.companyId);
    if (company === null) {
      throw new TenantAccessError("not_found", "Workspace was not found.");
    }
    const members = await ctx.db
      .query("companyMembers")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .collect();
    return {
      company,
      role: access.member.role,
      members,
    };
  },
});

export const createCompany = mutation({
  args: {
    name: v.string(),
    currency: v.string(),
    defaultTaxRateBps: v.number(),
    defaultLowStockThreshold: v.number(),
    taxId: v.optional(v.string()),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    const identity = await requireIdentity(rls);
    const name = args.name.trim();
    if (name.length < 2) {
      throw new Error("Workspace name must be at least 2 characters.");
    }
    assertValidTaxAndThreshold(args.defaultTaxRateBps, args.defaultLowStockThreshold);

    const now = Date.now();
    const companyId = await ctx.db.insert("companies", {
      name,
      slug: `${slugifyCompanyName(name)}-${String(now).slice(-4)}`,
      currency: args.currency.trim().toUpperCase(),
      defaultTaxRateBps: args.defaultTaxRateBps,
      defaultLowStockThreshold: args.defaultLowStockThreshold,
      ...(args.taxId !== undefined ? { taxId: args.taxId.trim() } : {}),
      ...(args.address !== undefined ? { address: args.address.trim() } : {}),
      ...(args.phone !== undefined ? { phone: args.phone.trim() } : {}),
      createdBy: identity.subject,
      createdAt: now,
    });

    await ctx.db.insert("companyMembers", {
      companyId,
      userId: identity.subject,
      email: identity.email ?? "",
      name: identity.name ?? identity.email ?? "Workspace Owner",
      role: "owner",
      createdAt: now,
    });

    return companyId;
  },
});

export const updateCompany = mutation({
  args: {
    companyId: v.id("companies"),
    name: v.string(),
    currency: v.string(),
    defaultTaxRateBps: v.number(),
    defaultLowStockThreshold: v.number(),
    taxId: v.optional(v.string()),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyRole(rls, args.companyId, "manager");
    const name = args.name.trim();
    if (name.length < 2) {
      throw new Error("Workspace name must be at least 2 characters.");
    }
    assertValidTaxAndThreshold(args.defaultTaxRateBps, args.defaultLowStockThreshold);

    const existing = await ctx.db.get(args.companyId);
    if (existing === null) {
      throw new TenantAccessError("not_found", "Workspace was not found.");
    }

    await ctx.db.patch(args.companyId, {
      name,
      currency: args.currency.trim().toUpperCase(),
      defaultTaxRateBps: args.defaultTaxRateBps,
      defaultLowStockThreshold: args.defaultLowStockThreshold,
      ...(args.taxId !== undefined ? { taxId: args.taxId.trim() } : {}),
      ...(args.address !== undefined ? { address: args.address.trim() } : {}),
      ...(args.phone !== undefined ? { phone: args.phone.trim() } : {}),
    });
    return args.companyId;
  },
});

export const addMember = mutation({
  args: {
    companyId: v.id("companies"),
    userId: v.string(),
    email: v.string(),
    name: v.string(),
    role: memberRoleValidator,
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyRole(rls, args.companyId, "owner");

    const existing = await ctx.db
      .query("companyMembers")
      .withIndex("by_company_user", (q) =>
        q.eq("companyId", args.companyId).eq("userId", args.userId.trim())
      )
      .unique();
    if (existing !== null) {
      throw new Error("Member already belongs to this workspace.");
    }

    return await ctx.db.insert("companyMembers", {
      companyId: args.companyId,
      userId: args.userId.trim(),
      email: args.email.trim().toLowerCase(),
      name: args.name.trim(),
      role: args.role,
      createdAt: Date.now(),
    });
  },
});

export const updateMemberRole = mutation({
  args: {
    companyId: v.id("companies"),
    memberId: v.id("companyMembers"),
    role: memberRoleValidator,
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyRole(rls, args.companyId, "owner");

    const target = assertTenantDoc(
      await ctx.db.get(args.memberId),
      args.companyId,
      "member"
    );
    const members = await ctx.db
      .query("companyMembers")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .collect();

    const check = canModifyMemberRole(
      members.map((m) => ({ id: m._id, role: m.role })),
      target._id,
      args.role
    );
    if (!check.ok) {
      throw new Error("A workspace must keep at least one owner.");
    }

    await ctx.db.patch(target._id, { role: args.role });
    return target._id;
  },
});

export const removeMember = mutation({
  args: {
    companyId: v.id("companies"),
    memberId: v.id("companyMembers"),
  },
  handler: async (ctx, args) => {
    const rls = createConvexRlsContext(ctx);
    await requireCompanyRole(rls, args.companyId, "owner");

    const target = assertTenantDoc(
      await ctx.db.get(args.memberId),
      args.companyId,
      "member"
    );
    const members = await ctx.db
      .query("companyMembers")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .collect();

    const check = canModifyMemberRole(
      members.map((m) => ({ id: m._id, role: m.role })),
      target._id,
      null
    );
    if (!check.ok) {
      throw new Error("A workspace must keep at least one owner.");
    }

    await ctx.db.delete(target._id);
    return target._id;
  },
});

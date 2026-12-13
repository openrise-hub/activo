import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const memberRoleValidator = v.union(
  v.literal("owner"),
  v.literal("manager"),
  v.literal("member")
);

export const movementTypeValidator = v.union(
  v.literal("in"),
  v.literal("out"),
  v.literal("adjustment"),
  v.literal("invoice_issue"),
  v.literal("invoice_void")
);

export const invoiceStatusValidator = v.union(
  v.literal("draft"),
  v.literal("issued"),
  v.literal("paid"),
  v.literal("void")
);

export default defineSchema({
  companies: defineTable({
    name: v.string(),
    slug: v.string(),
    currency: v.string(),
    defaultTaxRateBps: v.number(),
    defaultLowStockThreshold: v.number(),
    taxId: v.optional(v.string()),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
    createdBy: v.string(),
    createdAt: v.number(),
  }).index("by_slug", ["slug"]),

  companyMembers: defineTable({
    companyId: v.id("companies"),
    userId: v.string(),
    email: v.string(),
    name: v.string(),
    role: memberRoleValidator,
    createdAt: v.number(),
  })
    .index("by_company_user", ["companyId", "userId"])
    .index("by_user", ["userId"])
    .index("by_company", ["companyId"]),

  items: defineTable({
    companyId: v.id("companies"),
    sku: v.optional(v.string()),
    name: v.string(),
    category: v.string(),
    unit: v.string(),
    salePriceCents: v.number(),
    lowStockThreshold: v.number(),
    quantityOnHand: v.number(),
    fifoValueCents: v.number(),
    notes: v.optional(v.string()),
    archived: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_company", ["companyId"])
    .index("by_company_sku", ["companyId", "sku"])
    .index("by_company_archived", ["companyId", "archived"]),

  stockLots: defineTable({
    companyId: v.id("companies"),
    itemId: v.id("items"),
    quantityInitial: v.number(),
    quantityRemaining: v.number(),
    unitCostCents: v.number(),
    receivedAt: v.number(),
    reference: v.optional(v.string()),
    createdBy: v.string(),
  })
    .index("by_item_fifo", ["companyId", "itemId", "receivedAt"])
    .index("by_company", ["companyId"]),

  stockMovements: defineTable({
    companyId: v.id("companies"),
    itemId: v.id("items"),
    type: movementTypeValidator,
    quantityDelta: v.number(),
    unitCostCents: v.number(),
    totalCostCents: v.number(),
    invoiceId: v.optional(v.id("invoices")),
    note: v.optional(v.string()),
    clientMutationId: v.optional(v.string()),
    createdBy: v.string(),
    createdAt: v.number(),
  })
    .index("by_company_time", ["companyId", "createdAt"])
    .index("by_item_time", ["companyId", "itemId", "createdAt"])
    .index("by_mutation_id", ["companyId", "clientMutationId"]),

  clients: defineTable({
    companyId: v.id("companies"),
    name: v.string(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    taxId: v.optional(v.string()),
    notes: v.optional(v.string()),
    archived: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_company", ["companyId"])
    .index("by_company_archived", ["companyId", "archived"]),

  invoices: defineTable({
    companyId: v.id("companies"),
    invoiceNumber: v.string(),
    clientId: v.optional(v.id("clients")),
    clientNameSnapshot: v.string(),
    status: invoiceStatusValidator,
    currency: v.string(),
    subtotalCents: v.number(),
    taxRateBps: v.number(),
    taxCents: v.number(),
    discountCents: v.number(),
    totalCents: v.number(),
    cogsCents: v.number(),
    notes: v.optional(v.string()),
    clientMutationId: v.optional(v.string()),
    issuedAt: v.optional(v.number()),
    paidAt: v.optional(v.number()),
    createdBy: v.string(),
    createdAt: v.number(),
  })
    .index("by_company_time", ["companyId", "createdAt"])
    .index("by_company_number", ["companyId", "invoiceNumber"])
    .index("by_client", ["companyId", "clientId"])
    .index("by_mutation_id", ["companyId", "clientMutationId"]),

  invoiceLines: defineTable({
    companyId: v.id("companies"),
    invoiceId: v.id("invoices"),
    itemId: v.id("items"),
    itemNameSnapshot: v.string(),
    unitSnapshot: v.string(),
    quantity: v.number(),
    unitPriceCents: v.number(),
    lineTotalCents: v.number(),
    lineCogsCents: v.number(),
  }).index("by_invoice", ["companyId", "invoiceId"]),
});

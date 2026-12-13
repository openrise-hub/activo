import { describe, expect, it } from "vitest";
import {
  buildWorkspaceBackupJson,
  computeDashboardMetrics,
} from "../dashboard";
import type { InvoiceRecord } from "../billing";
import type { ItemRecord } from "../inventory";

describe("dashboard metrics and portable backup", () => {
  const now = new Date("2026-12-13T12:00:00Z").getTime();
  const items: readonly ItemRecord[] = [
    {
      id: "i1",
      companyId: "c1",
      name: "Beans",
      category: "Grains",
      unit: "kg",
      salePriceCents: 300,
      lowStockThreshold: 5,
      quantityOnHand: 2,
      fifoValueCents: 300,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "i2",
      companyId: "c1",
      name: "Rice",
      category: "Grains",
      unit: "kg",
      salePriceCents: 250,
      lowStockThreshold: 4,
      quantityOnHand: 20,
      fifoValueCents: 2000,
      archived: false,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const invoices: readonly InvoiceRecord[] = [
    {
      id: "inv1",
      companyId: "c1",
      invoiceNumber: "INV-0001",
      clientNameSnapshot: "Walk-in",
      status: "paid",
      currency: "USD",
      subtotalCents: 1000,
      taxRateBps: 0,
      taxCents: 0,
      discountCents: 0,
      totalCents: 1000,
      cogsCents: 600,
      issuedAt: now - 3600_000,
      createdBy: "u1",
      createdAt: now - 3600_000,
    },
    {
      id: "inv2",
      companyId: "c1",
      invoiceNumber: "INV-0002",
      clientNameSnapshot: "Walk-in",
      status: "void",
      currency: "USD",
      subtotalCents: 500,
      taxRateBps: 0,
      taxCents: 0,
      discountCents: 0,
      totalCents: 500,
      cogsCents: 200,
      issuedAt: now - 3600_000,
      createdBy: "u1",
      createdAt: now - 3600_000,
    },
  ];

  it("computes FIFO valuation, period sales, FIFO gross margin, low-stock alerts, and 7-day series", () => {
    const metrics = computeDashboardMetrics(items, invoices, 30, now);
    expect(metrics.totalInventoryValueCents).toBe(2300);
    expect(metrics.lowStockItems.map((i) => i.id)).toEqual(["i1"]);
    expect(metrics.periodSalesCents).toBe(1000);
    expect(metrics.periodCogsCents).toBe(600);
    expect(metrics.periodGrossMarginCents).toBe(400);
    expect(metrics.grossMarginPercent).toBe(40);
    expect(metrics.dailySeries).toHaveLength(7);
  });

  it("serializes a structured portable JSON backup", () => {
    const json = buildWorkspaceBackupJson({
      companyName: "Coop Sur",
      exportedAt: now,
      items,
      lots: [],
      movements: [],
      clients: [],
      invoices,
      invoiceLines: [],
    });
    const parsed = JSON.parse(json) as { version: number; companyName: string; items: unknown[] };
    expect(parsed.version).toBe(1);
    expect(parsed.companyName).toBe("Coop Sur");
    expect(parsed.items).toHaveLength(2);
  });
});

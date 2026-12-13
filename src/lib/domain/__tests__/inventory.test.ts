import { describe, expect, it } from "vitest";
import {
  exportItemsToCsv,
  parseItemsImportCsv,
  validateItemInput,
} from "../inventory";

describe("inventory item validation and CSV workflows", () => {
  it("validates item input and converts sale price into integer cents", () => {
    const result = validateItemInput({
      name: "  Black Beans 1kg  ",
      sku: "  BN-001 ",
      category: "Grains",
      unit: "kg",
      salePrice: "3.45",
      lowStockThreshold: "8",
      notes: "Local harvest",
    });
    expect(result).toEqual({
      ok: true,
      value: {
        name: "Black Beans 1kg",
        sku: "BN-001",
        category: "Grains",
        unit: "kg",
        salePriceCents: 345,
        lowStockThreshold: 8,
        notes: "Local harvest",
      },
    });
  });

  it("parses CSV import with preview rows and per-row validation errors", () => {
    const csv = [
      "name,sku,category,unit,sale_price,low_stock_threshold",
      "Corn Flour,CF-1,Pantry,kg,2.20,10",
      ",BAD-1,Pantry,kg,1.00,5",
      "Sugar,SG-1,Pantry,kg,not-a-price,5",
    ].join("\n");

    const preview = parseItemsImportCsv(csv, 5);
    expect(preview.ok).toBe(true);
    if (!preview.ok) {
      return;
    }
    expect(preview.validRows).toHaveLength(1);
    expect(preview.validRows[0]?.name).toBe("Corn Flour");
    expect(preview.validRows[0]?.salePriceCents).toBe(220);
    expect(preview.rowErrors).toHaveLength(2);
  });

  it("exports items to CSV with formula injection neutralized", () => {
    const csv = exportItemsToCsv([
      {
        id: "i1",
        companyId: "c1",
        sku: "=HYPERLINK()",
        name: "Rice",
        category: "Grains",
        unit: "kg",
        salePriceCents: 250,
        lowStockThreshold: 4,
        quantityOnHand: 12,
        fifoValueCents: 1800,
        archived: false,
        createdAt: 1000,
        updatedAt: 1000,
      },
    ]);
    expect(csv).toContain("'=HYPERLINK()");
    expect(csv).toContain("2.50");
  });
});

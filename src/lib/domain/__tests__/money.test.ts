import { describe, expect, it } from "vitest";
import {
  assertSafeIntegerCents,
  calculateInvoiceTotals,
  calculateLineTotalCents,
  calculateTaxCents,
  clampDiscountCents,
  formatMoneyCents,
  parseMoneyToCents,
} from "../money";

describe("money domain math", () => {
  it("validates integer cents and rejects floats or NaN", () => {
    expect(assertSafeIntegerCents(0, "amount")).toBe(0);
    expect(assertSafeIntegerCents(1250, "amount")).toBe(1250);
    expect(() => assertSafeIntegerCents(12.5, "amount")).toThrow();
    expect(() => assertSafeIntegerCents(Number.NaN, "amount")).toThrow();
  });

  it("parses decimal strings safely into integer minor units", () => {
    expect(parseMoneyToCents("12.34")).toEqual({ ok: true, cents: 1234 });
    expect(parseMoneyToCents("0.10")).toEqual({ ok: true, cents: 10 });
    expect(parseMoneyToCents("19.99")).toEqual({ ok: true, cents: 1999 });
    expect(parseMoneyToCents("5")).toEqual({ ok: true, cents: 500 });
    expect(parseMoneyToCents("1,250.5")).toEqual({ ok: true, cents: 125050 });
    expect(parseMoneyToCents("-1.00")).toEqual({
      ok: false,
      reason: "negative_amount",
    });
    expect(parseMoneyToCents("12.345")).toEqual({
      ok: false,
      reason: "too_many_decimals",
    });
    expect(parseMoneyToCents("abc")).toEqual({
      ok: false,
      reason: "invalid_format",
    });
  });

  it("calculates basis-point tax using integer rounding", () => {
    expect(calculateTaxCents(10000, 1600)).toBe(1600);
    expect(calculateTaxCents(333, 1600)).toBe(53);
    expect(calculateTaxCents(1999, 825)).toBe(165);
    expect(calculateTaxCents(5000, 0)).toBe(0);
    expect(() => calculateTaxCents(1000, -100)).toThrow();
  });

  it("clamps discounts between zero and subtotal", () => {
    expect(clampDiscountCents(500, 2000)).toBe(500);
    expect(clampDiscountCents(3000, 2000)).toBe(2000);
    expect(clampDiscountCents(-50, 2000)).toBe(0);
  });

  it("computes invoice line and rolled-up totals accurately", () => {
    expect(calculateLineTotalCents(3, 499)).toBe(1497);
    const totals = calculateInvoiceTotals({
      lines: [
        { quantity: 2, unitPriceCents: 1250 },
        { quantity: 3, unitPriceCents: 499 },
      ],
      discountCents: 500,
      taxRateBps: 1600,
    });
    expect(totals).toEqual({
      subtotalCents: 3997,
      discountCents: 500,
      taxableCents: 3497,
      taxCents: 560,
      totalCents: 4057,
    });
  });

  it("formats currency with Intl.NumberFormat", () => {
    const formatted = formatMoneyCents(125099, "USD", "en-US");
    expect(formatted).toContain("1,250.99");
  });
});

import { describe, expect, it } from "vitest";
import { formatPluralCount } from "@/lib/i18n/plural";

describe("formatPluralCount", () => {
  it("formats zero, singular, plural, and thousands counts in English", () => {
    expect(formatPluralCount(0, "active item", "active items")).toBe("0 active items");
    expect(formatPluralCount(1, "active item", "active items")).toBe("1 active item");
    expect(formatPluralCount(2, "active item", "active items")).toBe("2 active items");
    expect(formatPluralCount(1250, "active item", "active items")).toBe(
      "1,250 active items"
    );
  });

  it("formats counts using the provided locale", () => {
    expect(formatPluralCount(1, "factura", "facturas", "es")).toBe("1 factura");
    expect(formatPluralCount(3, "factura", "facturas", "es")).toBe("3 facturas");
  });
});

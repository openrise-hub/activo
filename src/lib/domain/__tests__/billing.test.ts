import { describe, expect, it } from "vitest";
import {
  formatNextInvoiceNumber,
  validateClientInput,
  validateInvoiceDraft,
} from "../billing";

describe("billing domain validation and invoice numbering", () => {
  it("validates client details and rejects malformed emails or short names", () => {
    expect(
      validateClientInput({
        name: "  Maria Gonzalez ",
        phone: "+1 555 0199",
        email: "MARIA@COOP.EXAMPLE",
        taxId: "V-10203040",
        address: "Av. Bolivar",
      })
    ).toEqual({
      ok: true,
      value: {
        name: "Maria Gonzalez",
        phone: "+1 555 0199",
        email: "maria@coop.example",
        taxId: "V-10203040",
        address: "Av. Bolivar",
        notes: undefined,
      },
    });

    const invalid = validateClientInput({ name: "M", email: "not-an-email" });
    expect(invalid.ok).toBe(false);
  });

  it("generates sequential zero-padded invoice numbers per company", () => {
    expect(formatNextInvoiceNumber([])).toBe("INV-0001");
    expect(formatNextInvoiceNumber(["INV-0001", "INV-0004"])).toBe("INV-0005");
    expect(formatNextInvoiceNumber(["INV-0099"])).toBe("INV-0100");
  });

  it("validates invoice lines against available stock", () => {
    const res = validateInvoiceDraft({
      lines: [
        {
          itemId: "itm_1",
          itemName: "Rice",
          unit: "kg",
          quantity: 10,
          availableStock: 4,
          unitPriceCents: 250,
        },
      ],
      discountCents: 0,
      taxRateBps: 1600,
    });
    expect(res.ok).toBe(false);
  });
});

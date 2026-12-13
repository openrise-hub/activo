import { describe, expect, it } from "vitest";
import {
  applyCreateItem,
  applyStockIn,
  EMPTY_INVENTORY_STATE,
} from "../inventory-reducer";
import {
  applyCreateClient,
  applyIssueInvoice,
  applyMarkInvoicePaid,
  applyVoidInvoice,
  EMPTY_BILLING_STATE,
} from "../billing-reducer";

describe("billing reducer atomic invoicing, FIFO deduction, idempotency, and void", () => {
  it("issues an invoice with FIFO stock deduction, enforces replay idempotency, marks paid, and voids cleanly", () => {
    const itemStep = applyCreateItem(EMPTY_INVENTORY_STATE, "co_1", {
      name: "Black Beans 1kg",
      category: "Grains",
      unit: "kg",
      salePriceCents: 350,
      lowStockThreshold: 3,
    });
    if (!itemStep.result.ok) {
      throw new Error("item creation failed");
    }
    const itemId = itemStep.result.id;

    const lot1 = applyStockIn(itemStep.next, {
      companyId: "co_1",
      itemId,
      quantity: 4,
      unitCostCents: 150,
      receivedAt: 1000,
    });
    const lot2 = applyStockIn(lot1.next, {
      companyId: "co_1",
      itemId,
      quantity: 4,
      unitCostCents: 200,
      receivedAt: 2000,
    });

    const clientStep = applyCreateClient(EMPTY_BILLING_STATE, "co_1", {
      name: "Comunidad Norte",
      phone: "+1 555 0101",
      email: "norte@coop.example",
      address: undefined,
      taxId: undefined,
      notes: undefined,
    });
    if (!clientStep.result.ok) {
      throw new Error("client creation failed");
    }

    const issued = applyIssueInvoice(clientStep.next, lot2.next, {
      companyId: "co_1",
      clientId: clientStep.result.id,
      clientNameSnapshot: "Comunidad Norte",
      currency: "USD",
      taxRateBps: 1000,
      discountCents: 100,
      clientMutationId: "inv-mut-1",
      lines: [
        {
          itemId,
          itemNameSnapshot: "Black Beans 1kg",
          unitSnapshot: "kg",
          quantity: 6,
          unitPriceCents: 350,
        },
      ],
    });
    expect(issued.result.ok).toBe(true);
    if (!issued.result.ok) {
      return;
    }

    const invoice = issued.billing.invoices[0];
    expect(invoice?.invoiceNumber).toBe("INV-0001");
    expect(invoice?.subtotalCents).toBe(2100);
    expect(invoice?.discountCents).toBe(100);
    expect(invoice?.taxCents).toBe(200);
    expect(invoice?.totalCents).toBe(2200);
    expect(invoice?.cogsCents).toBe(4 * 150 + 2 * 200);
    expect(issued.inventory.items[0]?.quantityOnHand).toBe(2);

    const replay = applyIssueInvoice(issued.billing, issued.inventory, {
      companyId: "co_1",
      clientId: clientStep.result.id,
      clientNameSnapshot: "Comunidad Norte",
      currency: "USD",
      taxRateBps: 1000,
      discountCents: 100,
      clientMutationId: "inv-mut-1",
      lines: [
        {
          itemId,
          itemNameSnapshot: "Black Beans 1kg",
          unitSnapshot: "kg",
          quantity: 6,
          unitPriceCents: 350,
        },
      ],
    });
    expect(replay.result.ok).toBe(true);
    expect(replay.billing.invoices).toHaveLength(1);
    expect(replay.inventory.items[0]?.quantityOnHand).toBe(2);

    const paid = applyMarkInvoicePaid(replay.billing, "co_1", issued.result.id);
    expect(paid.result.ok).toBe(true);
    expect(paid.next.invoices[0]?.status).toBe("paid");

    const voided = applyVoidInvoice(
      paid.next,
      replay.inventory,
      "co_1",
      issued.result.id
    );
    expect(voided.result.ok).toBe(true);
    expect(voided.billing.invoices[0]?.status).toBe("void");
    expect(voided.inventory.items[0]?.quantityOnHand).toBe(8);
    expect(
      voided.inventory.movements.some((m) => m.type === "invoice_void")
    ).toBe(true);
  });
});

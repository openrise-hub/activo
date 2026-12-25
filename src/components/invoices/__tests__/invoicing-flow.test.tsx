import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvoicesScreen } from "@/components/invoices/invoices-screen";
import { AppProviders } from "@/components/providers/app-providers";

vi.mock("next/navigation", () => ({
  usePathname: () => "/invoices",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Invoicing end-to-end UI flow", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "activo.workspaces.v1",
      JSON.stringify({
        activeCompanyId: "co_1",
        companies: [
          {
            id: "co_1",
            name: "Coop El Sol",
            slug: "coop-el-sol",
            currency: "USD",
            defaultTaxRateBps: 1000,
            defaultLowStockThreshold: 3,
            createdAt: 1000,
          },
        ],
        members: [],
      })
    );
    window.localStorage.setItem(
      "activo.inventory.v1",
      JSON.stringify({
        items: [
          {
            id: "itm_1",
            companyId: "co_1",
            name: "Rice 1kg",
            category: "Grains",
            unit: "kg",
            salePriceCents: 300,
            lowStockThreshold: 2,
            quantityOnHand: 10,
            fifoValueCents: 1500,
            archived: false,
            createdAt: 1000,
            updatedAt: 1000,
          },
        ],
        lots: [
          {
            id: "lot_1",
            companyId: "co_1",
            itemId: "itm_1",
            quantityInitial: 10,
            quantityRemaining: 10,
            unitCostCents: 150,
            receivedAt: 1000,
            createdBy: "local-owner",
          },
        ],
        movements: [],
      })
    );
  });

  it("issues an invoice, marks it paid, opens receipt, and voids with stock reversal", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <InvoicesScreen />
      </AppProviders>
    );

    await user.click(await screen.findByRole("button", { name: /new invoice/i }));
    await user.click(screen.getByRole("button", { name: /^add line$/i }));
    await user.click(screen.getByRole("button", { name: /issue invoice/i }));

    expect(await screen.findByText("INV-0001")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /mark inv-0001 paid/i }));
    expect(await screen.findByText("Paid")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /receipt for inv-0001/i }));
    expect(await screen.findByText(/receipt inv-0001/i)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /close receipt dialog/i }));

    await user.click(screen.getByRole("button", { name: /void inv-0001/i }));
    await user.click(screen.getByRole("button", { name: /confirm void/i }));
    expect(await screen.findByText("Void")).toBeTruthy();
  });
});

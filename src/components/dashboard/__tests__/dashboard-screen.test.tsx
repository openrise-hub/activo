import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardScreen } from "@/components/dashboard/dashboard-screen";
import { AppProviders } from "@/components/providers/app-providers";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));

describe("DashboardScreen KPIs and 1-click quick restock", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "activo.workspaces.v1",
      JSON.stringify({
        activeCompanyId: "co_1",
        companies: [
          {
            id: "co_1",
            name: "Cooperativa El Valle",
            slug: "cooperativa-el-valle",
            currency: "USD",
            defaultTaxRateBps: 0,
            defaultLowStockThreshold: 5,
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
            name: "Black Beans 1kg",
            category: "Grains",
            unit: "kg",
            salePriceCents: 300,
            lowStockThreshold: 5,
            quantityOnHand: 2,
            fifoValueCents: 300,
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
            quantityInitial: 2,
            quantityRemaining: 2,
            unitCostCents: 150,
            receivedAt: 1000,
            createdBy: "local-owner",
          },
        ],
        movements: [],
      })
    );
  });

  it("displays low-stock alert and completes 1-click quick restock from dashboard", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <DashboardScreen />
      </AppProviders>
    );

    expect(await screen.findByText("Cooperativa El Valle")).toBeTruthy();
    expect(screen.getByText("1 active item")).toBeTruthy();
    expect(screen.getByText("Black Beans 1kg")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /restock/i }));
    const qtyInput = screen.getByLabelText(/quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "6");
    const costInput = screen.getByLabelText(/unit cost/i);
    await user.clear(costInput);
    await user.type(costInput, "1.50");
    await user.click(screen.getByRole("button", { name: /record movement/i }));

    expect(
      await screen.findByText(/all active items are above their reorder thresholds/i)
    ).toBeTruthy();
  });
});

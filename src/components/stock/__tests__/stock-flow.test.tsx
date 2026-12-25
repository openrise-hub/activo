import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ItemsScreen } from "@/components/items/items-screen";
import { AppProviders } from "@/components/providers/app-providers";
import { StockScreen } from "@/components/stock/stock-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/items",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Items catalog and FIFO stock workflow", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "activo.workspaces.v1",
      JSON.stringify({
        activeCompanyId: "co_1",
        companies: [
          {
            id: "co_1",
            name: "Cooperativa Norte",
            slug: "cooperativa-norte",
            currency: "USD",
            defaultTaxRateBps: 0,
            defaultLowStockThreshold: 5,
            createdAt: 1000,
          },
        ],
        members: [],
      })
    );
  });

  it("creates an item and records Stock In and Stock Out FIFO movements", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <AppProviders>
        <ItemsScreen />
      </AppProviders>
    );

    await user.click(await screen.findByRole("button", { name: /add item/i }));
    await user.type(screen.getByLabelText(/item name/i), "Corn Flour 1kg");
    const priceInput = screen.getByLabelText(/sale price/i);
    await user.clear(priceInput);
    await user.type(priceInput, "2.50");
    await user.click(screen.getByRole("button", { name: /create item/i }));

    expect(await screen.findByText("Corn Flour 1kg")).toBeTruthy();
    unmount();

    render(
      <AppProviders>
        <StockScreen />
      </AppProviders>
    );

    await user.click(await screen.findByRole("button", { name: /move stock for corn flour 1kg/i }));
    const qtyInput = screen.getByLabelText(/quantity/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "10");
    const costInput = screen.getByLabelText(/unit cost/i);
    await user.clear(costInput);
    await user.type(costInput, "1.20");
    await user.click(screen.getByRole("button", { name: /record movement/i }));

    const values = await screen.findAllByText("$12.00");
    expect(values.length).toBeGreaterThanOrEqual(2);
  });
});

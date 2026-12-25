import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsScreen } from "@/components/company/settings-screen";
import { AppProviders } from "@/components/providers/app-providers";

let mockSearch = "";
const replaceSpy = vi.fn((url: string) => {
  mockSearch = url.includes("?") ? (url.split("?")[1] ?? "") : "";
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings",
  useRouter: () => ({ push: vi.fn(), replace: replaceSpy }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

describe("SettingsScreen company settings and roles", () => {
  beforeEach(() => {
    mockSearch = "";
    replaceSpy.mockClear();
    window.localStorage.clear();
    window.localStorage.setItem(
      "activo.workspaces.v1",
      JSON.stringify({
        activeCompanyId: "co_1",
        companies: [
          {
            id: "co_1",
            name: "Bodega Central",
            slug: "bodega-central",
            currency: "USD",
            defaultTaxRateBps: 1600,
            defaultLowStockThreshold: 5,
            createdAt: 1000,
          },
        ],
        members: [
          {
            id: "mem_1",
            companyId: "co_1",
            userId: "u_1",
            name: "Elena Cruz",
            email: "elena@coop.example",
            role: "owner",
            createdAt: 1000,
          },
        ],
      })
    );
  });

  it("adds a team member and protects the last owner from removal", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <AppProviders>
        <SettingsScreen />
      </AppProviders>
    );

    await user.click(await screen.findByRole("tab", { name: /team & roles/i }));
    expect(replaceSpy).toHaveBeenCalledWith("/settings?tab=team", { scroll: false });
    rerender(
      <AppProviders>
        <SettingsScreen />
      </AppProviders>
    );
    await user.type(await screen.findByLabelText(/full name/i), "Carlos Diaz");
    await user.type(screen.getByLabelText(/email address/i), "carlos@coop.example");
    await user.click(screen.getByRole("button", { name: /add member/i }));

    expect(await screen.findByText("Carlos Diaz")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Remove Elena Cruz" }));
    await user.click(screen.getByRole("button", { name: /remove member/i }));

    expect(
      await screen.findByText(/must keep at least one owner/i)
    ).toBeTruthy();
  });
});

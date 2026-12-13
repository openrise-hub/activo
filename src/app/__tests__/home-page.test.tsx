import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/providers/app-providers";
import HomePage from "../page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));

const agent = createAgent();

describe("HomePage onboarding and app shell", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows Create Company onboarding when 0 companies exist and allows creating a workspace", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <HomePage />
      </AppProviders>
    );

    expect(
      await screen.findByRole("heading", {
        name: /create your community workspace/i,
      })
    ).toBeTruthy();

    const components = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more");
    for (const entry of components) {
      expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    }

    await user.type(
      screen.getByLabelText(/workspace name/i),
      "Cooperativa San José"
    );
    await user.click(screen.getByRole("button", { name: /create workspace/i }));

    expect(
      await screen.findByRole("heading", { name: "Cooperativa San José" })
    ).toBeTruthy();
  });

  it("toggles locale EN/ES and theme light/dark", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <HomePage />
      </AppProviders>
    );

    const localeButton = await screen.findByRole("button", {
      name: /switch language/i,
    });
    await user.click(localeButton);
    expect(document.documentElement.lang).toBe("es");

    const themeButton = screen.getByRole("button", {
      name: /cambiar tema de color/i,
    });
    await user.click(themeButton);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});

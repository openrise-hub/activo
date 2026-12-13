import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { describe, expect, it } from "vitest";
import HomePage from "../page";

const agent = createAgent();

describe("HomePage", () => {
  it("renders setup instructions when keys are missing and exposes named ui-sdk controls", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", { name: /lightweight inventory and invoicing/i })
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: /finish local environment setup/i })
    ).toBeTruthy();

    const components = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more");
    for (const entry of components) {
      expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
    }
    const labels = components.map((entry) => entry.label);
    expect(labels).toContain("Sign In");
    expect(labels).toContain("Create Account");
  });
});

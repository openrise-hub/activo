import { describe, expect, it } from "vitest";
import { buildStressFixture } from "@/components/dev/break-ui-fixtures";

describe("buildStressFixture", () => {
  it("builds empty, one, demo, worst-case, and 1,000-row datasets", () => {
    const empty = buildStressFixture("empty", 1_700_000_000_000);
    expect(empty.inventory.items).toHaveLength(0);
    expect(empty.billing.invoices).toHaveLength(0);

    const one = buildStressFixture("one", 1_700_000_000_000);
    expect(one.inventory.items).toHaveLength(1);
    expect(one.billing.clients).toHaveLength(1);
    expect(one.billing.invoices).toHaveLength(1);

    const demo = buildStressFixture("demo", 1_700_000_000_000);
    expect(demo.inventory.items.length).toBeGreaterThanOrEqual(3);

    const worst = buildStressFixture("worst", 1_700_000_000_000);
    const firstItem = worst.inventory.items[0];
    expect(firstItem?.name.length).toBeGreaterThan(70);

    const thousand = buildStressFixture("thousand", 1_700_000_000_000);
    expect(thousand.inventory.items).toHaveLength(1000);
  });
});

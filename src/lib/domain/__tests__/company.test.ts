import { describe, expect, it } from "vitest";
import {
  canModifyMemberRole,
  slugifyCompanyName,
  validateCompanyInput,
} from "../company";

describe("company domain validation and rules", () => {
  it("slugifies Spanish and accented community names cleanly", () => {
    expect(slugifyCompanyName("Cooperativa San José")).toBe("cooperativa-san-jose");
    expect(slugifyCompanyName("  Bodega La Piña #2!  ")).toBe("bodega-la-pina-2");
    expect(slugifyCompanyName("   ")).toBe("workspace");
  });

  it("validates valid company payloads and normalizes optional fields", () => {
    const result = validateCompanyInput({
      name: "  Cooperativa El Valle  ",
      currency: "USD",
      defaultTaxRatePercent: "16",
      defaultLowStockThreshold: "5",
      taxId: "  J-12345678-9 ",
      address: "  Calle Principal 14 ",
      phone: "",
    });
    expect(result).toEqual({
      ok: true,
      value: {
        name: "Cooperativa El Valle",
        slug: "cooperativa-el-valle",
        currency: "USD",
        defaultTaxRateBps: 1600,
        defaultLowStockThreshold: 5,
        taxId: "J-12345678-9",
        address: "Calle Principal 14",
        phone: undefined,
      },
    });
  });

  it("rejects empty names, unsupported currencies, and invalid tax or thresholds", () => {
    const result = validateCompanyInput({
      name: "A",
      currency: "ZZZ",
      defaultTaxRatePercent: "150",
      defaultLowStockThreshold: "-2",
    });
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.fieldErrors.name).toBeDefined();
    expect(result.fieldErrors.currency).toBeDefined();
    expect(result.fieldErrors.defaultTaxRatePercent).toBeDefined();
    expect(result.fieldErrors.defaultLowStockThreshold).toBeDefined();
  });

  it("prevents demoting or removing the last remaining owner", () => {
    const members = [
      { id: "m1", role: "owner" as const },
      { id: "m2", role: "manager" as const },
    ];
    expect(canModifyMemberRole(members, "m1", "manager")).toEqual({
      ok: false,
      reason: "last_owner",
    });
    expect(canModifyMemberRole(members, "m1", null)).toEqual({
      ok: false,
      reason: "last_owner",
    });
    expect(canModifyMemberRole(members, "m2", "member")).toEqual({ ok: true });

    const twoOwners = [
      { id: "m1", role: "owner" as const },
      { id: "m2", role: "owner" as const },
    ];
    expect(canModifyMemberRole(twoOwners, "m1", "manager")).toEqual({ ok: true });
  });
});

import { describe, expect, it } from "vitest";
import {
  assertTenantDoc,
  hasRequiredRole,
  requireCompanyMember,
  requireCompanyRole,
  requireIdentity,
  TenantAccessError,
  type CompanyMemberRecord,
  type RlsContext,
} from "../rls";

function createMockContext(params: {
  subject: string | null;
  members: readonly CompanyMemberRecord[];
}): RlsContext {
  return {
    auth: {
      getUserIdentity: () =>
        Promise.resolve(
          params.subject === null
            ? null
            : {
                subject: params.subject,
                email: `${params.subject}@example.com`,
                name: `User ${params.subject}`,
              }
        ),
    },
    findMembership: (companyId: string, userId: string) =>
      Promise.resolve(
        params.members.find(
          (member) => member.companyId === companyId && member.userId === userId
        ) ?? null
      ),
  };
}

describe("Convex multi-tenant RLS guards", () => {
  const members: readonly CompanyMemberRecord[] = [
    { _id: "m1", companyId: "co-a", userId: "user-owner", role: "owner" },
    { _id: "m2", companyId: "co-a", userId: "user-manager", role: "manager" },
    { _id: "m3", companyId: "co-a", userId: "user-member", role: "member" },
    { _id: "m4", companyId: "co-b", userId: "user-other", role: "owner" },
  ];

  it("rejects unauthenticated requests", async () => {
    const ctx = createMockContext({ subject: null, members });
    await expect(requireIdentity(ctx)).rejects.toThrow(TenantAccessError);
    await expect(requireCompanyMember(ctx, "co-a")).rejects.toMatchObject({
      code: "unauthenticated",
    });
  });

  it("blocks cross-tenant company access even for authenticated owners of another company", async () => {
    const ctx = createMockContext({ subject: "user-other", members });
    await expect(requireCompanyMember(ctx, "co-a")).rejects.toMatchObject({
      code: "forbidden_tenant",
    });
    const allowed = await requireCompanyMember(ctx, "co-b");
    expect(allowed.member.role).toBe("owner");
  });

  it("enforces role hierarchy accurately", async () => {
    expect(hasRequiredRole("owner", "owner")).toBe(true);
    expect(hasRequiredRole("owner", "manager")).toBe(true);
    expect(hasRequiredRole("manager", "owner")).toBe(false);
    expect(hasRequiredRole("manager", "member")).toBe(true);
    expect(hasRequiredRole("member", "manager")).toBe(false);

    const memberCtx = createMockContext({ subject: "user-member", members });
    await expect(
      requireCompanyRole(memberCtx, "co-a", "manager")
    ).rejects.toMatchObject({ code: "insufficient_role" });

    const managerCtx = createMockContext({ subject: "user-manager", members });
    const access = await requireCompanyRole(managerCtx, "co-a", "manager");
    expect(access.member.userId).toBe("user-manager");
  });

  it("verifies referenced documents belong to the active tenant", () => {
    const item = { _id: "item-1", companyId: "co-a", name: "Beans" };
    expect(assertTenantDoc(item, "co-a", "item")).toBe(item);
    expect(() => assertTenantDoc(item, "co-b", "item")).toThrow(TenantAccessError);
    expect(() => assertTenantDoc(null, "co-a", "item")).toThrow(TenantAccessError);
  });
});

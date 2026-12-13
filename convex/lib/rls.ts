export type MemberRole = "owner" | "manager" | "member";

export type TenantAccessErrorCode =
  | "unauthenticated"
  | "forbidden_tenant"
  | "insufficient_role"
  | "not_found";

export class TenantAccessError extends Error {
  readonly code: TenantAccessErrorCode;

  constructor(code: TenantAccessErrorCode, message: string) {
    super(message);
    this.name = "TenantAccessError";
    this.code = code;
  }
}

export interface AuthIdentity {
  readonly subject: string;
  readonly email?: string | undefined;
  readonly name?: string | undefined;
}

export interface CompanyMemberRecord<TCompanyId extends string = string> {
  readonly _id: string;
  readonly companyId: TCompanyId;
  readonly userId: string;
  readonly role: MemberRole;
}

export interface RlsContext<TCompanyId extends string = string> {
  readonly auth: {
    readonly getUserIdentity: () => Promise<AuthIdentity | null>;
  };
  readonly findMembership: (
    companyId: TCompanyId,
    userId: string
  ) => Promise<CompanyMemberRecord<TCompanyId> | null>;
}

export interface AuthorizedTenantContext<TCompanyId extends string = string> {
  readonly identity: AuthIdentity;
  readonly member: CompanyMemberRecord<TCompanyId>;
}

const ROLE_RANK: Record<MemberRole, number> = {
  member: 1,
  manager: 2,
  owner: 3,
};

export function hasRequiredRole(
  actualRole: MemberRole,
  requiredRole: MemberRole
): boolean {
  return ROLE_RANK[actualRole] >= ROLE_RANK[requiredRole];
}

export async function requireIdentity<TCompanyId extends string>(
  ctx: Pick<RlsContext<TCompanyId>, "auth">
): Promise<AuthIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (identity === null) {
    throw new TenantAccessError(
      "unauthenticated",
      "Authentication is required to access workspace resources."
    );
  }
  return identity;
}

export async function requireCompanyMember<TCompanyId extends string>(
  ctx: RlsContext<TCompanyId>,
  companyId: TCompanyId
): Promise<AuthorizedTenantContext<TCompanyId>> {
  const identity = await requireIdentity(ctx);
  const member = await ctx.findMembership(companyId, identity.subject);
  if (member === null) {
    throw new TenantAccessError(
      "forbidden_tenant",
      "You do not have access to this workspace."
    );
  }
  return { identity, member };
}

export async function requireCompanyRole<TCompanyId extends string>(
  ctx: RlsContext<TCompanyId>,
  companyId: TCompanyId,
  requiredRole: MemberRole
): Promise<AuthorizedTenantContext<TCompanyId>> {
  const access = await requireCompanyMember(ctx, companyId);
  if (!hasRequiredRole(access.member.role, requiredRole)) {
    throw new TenantAccessError(
      "insufficient_role",
      `This action requires the ${requiredRole} role or higher.`
    );
  }
  return access;
}

export function assertTenantDoc<
  TDoc extends { readonly companyId: string },
>(
  doc: TDoc | null,
  companyId: TDoc["companyId"],
  entityName: string
): TDoc {
  if (doc?.companyId !== companyId) {
    throw new TenantAccessError(
      "not_found",
      `Requested ${entityName} was not found in this workspace.`
    );
  }
  return doc;
}

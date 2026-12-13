import type { MemberRole } from "../../../convex/lib/rls";
import { canModifyMemberRole } from "@/lib/domain/company";
import type {
  AddMemberArgs,
  CompanyMemberItem,
  CompanyRecord,
  CreateCompanyArgs,
  WorkspaceMutationResult,
} from "./types";

export interface PersistedWorkspaceState {
  readonly companies: readonly CompanyRecord[];
  readonly members: readonly CompanyMemberItem[];
  readonly activeCompanyId: string | null;
}

export const WORKSPACE_STORAGE_KEY = "activo.workspaces.v1";

export const EMPTY_WORKSPACE_STATE: PersistedWorkspaceState = {
  companies: [],
  members: [],
  activeCompanyId: null,
};

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${String(Date.now())}_${Math.floor(Math.random() * 10_000)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseCompanies(raw: unknown): readonly CompanyRecord[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (item): item is CompanyRecord =>
      isRecord(item) && typeof item.id === "string" && typeof item.name === "string"
  );
}

function parseMembers(raw: unknown): readonly CompanyMemberItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (item): item is CompanyMemberItem =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.companyId === "string"
  );
}

export function parsePersistedWorkspace(rawJson: string | null): PersistedWorkspaceState {
  if (rawJson === null) {
    return EMPTY_WORKSPACE_STATE;
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return EMPTY_WORKSPACE_STATE;
    }
    const companies = parseCompanies(parsed.companies);
    const members = parseMembers(parsed.members);
    const activeCompanyId =
      typeof parsed.activeCompanyId === "string"
        ? parsed.activeCompanyId
        : (companies[0]?.id ?? null);
    return { companies, members, activeCompanyId };
  } catch {
    return EMPTY_WORKSPACE_STATE;
  }
}

export function applyCreateCompany(
  state: PersistedWorkspaceState,
  input: CreateCompanyArgs
): { readonly next: PersistedWorkspaceState; readonly company: CompanyRecord } {
  const now = Date.now();
  const company: CompanyRecord = {
    id: generateId("co"),
    name: input.name,
    slug: input.slug,
    currency: input.currency,
    defaultTaxRateBps: input.defaultTaxRateBps,
    defaultLowStockThreshold: input.defaultLowStockThreshold,
    taxId: input.taxId,
    address: input.address,
    phone: input.phone,
    createdAt: now,
  };
  const ownerMember: CompanyMemberItem = {
    id: generateId("mem"),
    companyId: company.id,
    userId: "local-owner",
    name: "Workspace Owner",
    email: "owner@local.activo",
    role: "owner",
    createdAt: now,
  };
  return {
    company,
    next: {
      companies: [...state.companies, company],
      members: [...state.members, ownerMember],
      activeCompanyId: company.id,
    },
  };
}

export function applyUpdateCompany(
  state: PersistedWorkspaceState,
  companyId: string,
  input: CreateCompanyArgs
): { readonly next: PersistedWorkspaceState; readonly result: WorkspaceMutationResult } {
  const exists = state.companies.some((company) => company.id === companyId);
  if (!exists) {
    return { next: state, result: { ok: false, error: "Workspace was not found." } };
  }
  const companies = state.companies.map((company) =>
    company.id === companyId ? { ...company, ...input } : company
  );
  return { next: { ...state, companies }, result: { ok: true, id: companyId } };
}

export function applyAddMember(
  state: PersistedWorkspaceState,
  input: AddMemberArgs
): { readonly next: PersistedWorkspaceState; readonly result: WorkspaceMutationResult } {
  const normalizedEmail = input.email.trim().toLowerCase();
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2 || !normalizedEmail.includes("@")) {
    return {
      next: state,
      result: { ok: false, error: "Provide a valid member name and email." },
    };
  }
  const duplicate = state.members.some(
    (member) =>
      member.companyId === input.companyId && member.email === normalizedEmail
  );
  if (duplicate) {
    return {
      next: state,
      result: { ok: false, error: "This email is already on the team." },
    };
  }
  const member: CompanyMemberItem = {
    id: generateId("mem"),
    companyId: input.companyId,
    userId: generateId("usr"),
    name: trimmedName,
    email: normalizedEmail,
    role: input.role,
    createdAt: Date.now(),
  };
  return {
    next: { ...state, members: [...state.members, member] },
    result: { ok: true, id: member.id },
  };
}

export function applyUpdateMemberRole(
  state: PersistedWorkspaceState,
  companyId: string,
  memberId: string,
  role: MemberRole
): { readonly next: PersistedWorkspaceState; readonly result: WorkspaceMutationResult } {
  const companyMembers = state.members.filter((m) => m.companyId === companyId);
  const check = canModifyMemberRole(companyMembers, memberId, role);
  if (!check.ok) {
    return {
      next: state,
      result: {
        ok: false,
        error:
          check.reason === "last_owner"
            ? "A workspace must keep at least one owner."
            : "Member was not found.",
      },
    };
  }
  const members = state.members.map((member) =>
    member.id === memberId && member.companyId === companyId
      ? { ...member, role }
      : member
  );
  return { next: { ...state, members }, result: { ok: true, id: memberId } };
}

export function applyRemoveMember(
  state: PersistedWorkspaceState,
  companyId: string,
  memberId: string
): { readonly next: PersistedWorkspaceState; readonly result: WorkspaceMutationResult } {
  const companyMembers = state.members.filter((m) => m.companyId === companyId);
  const check = canModifyMemberRole(companyMembers, memberId, null);
  if (!check.ok) {
    return {
      next: state,
      result: {
        ok: false,
        error:
          check.reason === "last_owner"
            ? "A workspace must keep at least one owner."
            : "Member was not found.",
      },
    };
  }
  const members = state.members.filter(
    (member) => !(member.id === memberId && member.companyId === companyId)
  );
  return { next: { ...state, members }, result: { ok: true, id: memberId } };
}

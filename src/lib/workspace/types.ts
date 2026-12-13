import type { MemberRole } from "../../../convex/lib/rls";
import type { SupportedCurrency } from "@/lib/domain/company";

export interface CompanyRecord {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly currency: SupportedCurrency;
  readonly defaultTaxRateBps: number;
  readonly defaultLowStockThreshold: number;
  readonly taxId?: string | undefined;
  readonly address?: string | undefined;
  readonly phone?: string | undefined;
  readonly createdAt: number;
}

export interface CompanyMemberItem {
  readonly id: string;
  readonly companyId: string;
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: MemberRole;
  readonly createdAt: number;
}

export interface CreateCompanyArgs {
  readonly name: string;
  readonly slug: string;
  readonly currency: SupportedCurrency;
  readonly defaultTaxRateBps: number;
  readonly defaultLowStockThreshold: number;
  readonly taxId?: string | undefined;
  readonly address?: string | undefined;
  readonly phone?: string | undefined;
}

export interface AddMemberArgs {
  readonly companyId: string;
  readonly name: string;
  readonly email: string;
  readonly role: MemberRole;
}

export type WorkspaceMutationResult =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly error: string };

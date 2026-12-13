import type { MemberRole } from "../../../convex/lib/rls";

export const SUPPORTED_CURRENCIES = [
  { code: "USD", label: "USD ($)" },
  { code: "VES", label: "VES (Bs.)" },
  { code: "COP", label: "COP ($)" },
  { code: "MXN", label: "MXN ($)" },
  { code: "EUR", label: "EUR (€)" },
  { code: "ARS", label: "ARS ($)" },
  { code: "PEN", label: "PEN (S/)" },
  { code: "CLP", label: "CLP ($)" },
  { code: "BRL", label: "BRL (R$)" },
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number]["code"];

const CURRENCY_SET: ReadonlySet<string> = new Set(
  SUPPORTED_CURRENCIES.map((entry) => entry.code)
);

export interface CompanyFormInput {
  readonly name: string;
  readonly currency: string;
  readonly defaultTaxRatePercent: string;
  readonly defaultLowStockThreshold: string;
  readonly taxId?: string | undefined;
  readonly address?: string | undefined;
  readonly phone?: string | undefined;
}

export interface ValidatedCompanyPayload {
  readonly name: string;
  readonly slug: string;
  readonly currency: SupportedCurrency;
  readonly defaultTaxRateBps: number;
  readonly defaultLowStockThreshold: number;
  readonly taxId: string | undefined;
  readonly address: string | undefined;
  readonly phone: string | undefined;
}

export type CompanyFieldErrors = Partial<
  Record<
    "name" | "currency" | "defaultTaxRatePercent" | "defaultLowStockThreshold",
    string
  >
>;

export type ValidateCompanyResult =
  | { readonly ok: true; readonly value: ValidatedCompanyPayload }
  | { readonly ok: false; readonly fieldErrors: CompanyFieldErrors };

export type RoleChangeCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "member_not_found" | "last_owner" };

function normalizeOptionalText(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function slugifyCompanyName(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized.length > 0 ? normalized : "workspace";
}

function parseTaxRateBps(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    return null;
  }
  return Math.round(parsed * 100);
}

function parseThreshold(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1_000_000) {
    return null;
  }
  return parsed;
}

export function isSupportedCurrency(code: string): code is SupportedCurrency {
  return CURRENCY_SET.has(code);
}

export function validateCompanyInput(input: CompanyFormInput): ValidateCompanyResult {
  const fieldErrors: CompanyFieldErrors = {};
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2) {
    fieldErrors.name = "Enter at least 2 characters for the workspace name.";
  }
  const currencyCode = input.currency.trim().toUpperCase();
  if (!isSupportedCurrency(currencyCode)) {
    fieldErrors.currency = "Choose a supported currency code.";
  }
  const taxBps = parseTaxRateBps(input.defaultTaxRatePercent);
  if (taxBps === null) {
    fieldErrors.defaultTaxRatePercent = "Tax rate must be between 0 and 100%.";
  }
  const threshold = parseThreshold(input.defaultLowStockThreshold);
  if (threshold === null) {
    fieldErrors.defaultLowStockThreshold = "Low-stock threshold must be a whole number 0 or greater.";
  }

  if (
    Object.keys(fieldErrors).length > 0 ||
    !isSupportedCurrency(currencyCode) ||
    taxBps === null ||
    threshold === null
  ) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    value: {
      name: trimmedName,
      slug: slugifyCompanyName(trimmedName),
      currency: currencyCode,
      defaultTaxRateBps: taxBps,
      defaultLowStockThreshold: threshold,
      taxId: normalizeOptionalText(input.taxId),
      address: normalizeOptionalText(input.address),
      phone: normalizeOptionalText(input.phone),
    },
  };
}

export function canModifyMemberRole(
  members: readonly { readonly id: string; readonly role: MemberRole }[],
  targetMemberId: string,
  nextRole: MemberRole | null
): RoleChangeCheck {
  const target = members.find((member) => member.id === targetMemberId);
  if (target === undefined) {
    return { ok: false, reason: "member_not_found" };
  }
  if (target.role !== "owner" || nextRole === "owner") {
    return { ok: true };
  }
  const ownerCount = members.filter((member) => member.role === "owner").length;
  if (ownerCount <= 1) {
    return { ok: false, reason: "last_owner" };
  }
  return { ok: true };
}

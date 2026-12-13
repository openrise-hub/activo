export type ParseMoneyResult =
  | { readonly ok: true; readonly cents: number }
  | {
      readonly ok: false;
      readonly reason: "invalid_format" | "negative_amount" | "too_many_decimals" | "out_of_range";
    };

export interface InvoiceLinePriceInput {
  readonly quantity: number;
  readonly unitPriceCents: number;
}

export interface InvoiceTotalsInput {
  readonly lines: readonly InvoiceLinePriceInput[];
  readonly discountCents: number;
  readonly taxRateBps: number;
}

export interface InvoiceTotals {
  readonly subtotalCents: number;
  readonly discountCents: number;
  readonly taxableCents: number;
  readonly taxCents: number;
  readonly totalCents: number;
}

const BASIS_POINTS_DIVISOR = 10_000;
const MAX_TAX_RATE_BPS = 10_000;

export function assertSafeIntegerCents(value: number, fieldName: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${fieldName} must be a safe integer in cents`);
  }
  return value;
}

export function assertNonNegativeIntegerCents(value: number, fieldName: string): number {
  const checked = assertSafeIntegerCents(value, fieldName);
  if (checked < 0) {
    throw new RangeError(`${fieldName} must be non-negative`);
  }
  return checked;
}

export function parseMoneyToCents(raw: string): ParseMoneyResult {
  const normalized = raw.trim().replaceAll(",", "");
  if (normalized.length === 0) {
    return { ok: false, reason: "invalid_format" };
  }
  if (normalized.startsWith("-")) {
    return { ok: false, reason: "negative_amount" };
  }
  const match = /^(\d+)(?:\.(\d*))?$/.exec(normalized);
  if (!match) {
    return { ok: false, reason: "invalid_format" };
  }
  const wholePart = match[1] ?? "0";
  const fracPart = match[2] ?? "";
  if (fracPart.length > 2) {
    return { ok: false, reason: "too_many_decimals" };
  }
  const paddedFraction = fracPart.padEnd(2, "0");
  const cents = Number(wholePart) * 100 + Number(paddedFraction);
  if (!Number.isSafeInteger(cents)) {
    return { ok: false, reason: "out_of_range" };
  }
  return { ok: true, cents };
}

export function calculateTaxCents(taxableCents: number, taxRateBps: number): number {
  const safeTaxable = assertNonNegativeIntegerCents(taxableCents, "taxableCents");
  const safeBps = assertSafeIntegerCents(taxRateBps, "taxRateBps");
  if (safeBps < 0 || safeBps > MAX_TAX_RATE_BPS) {
    throw new RangeError("taxRateBps must be between 0 and 10000");
  }
  return Math.round((safeTaxable * safeBps) / BASIS_POINTS_DIVISOR);
}

export function clampDiscountCents(discountCents: number, subtotalCents: number): number {
  const safeSubtotal = assertNonNegativeIntegerCents(subtotalCents, "subtotalCents");
  const safeDiscount = assertSafeIntegerCents(discountCents, "discountCents");
  if (safeDiscount <= 0) {
    return 0;
  }
  return Math.min(safeDiscount, safeSubtotal);
}

export function calculateLineTotalCents(quantity: number, unitPriceCents: number): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive integer");
  }
  const safePrice = assertNonNegativeIntegerCents(unitPriceCents, "unitPriceCents");
  const total = quantity * safePrice;
  return assertSafeIntegerCents(total, "lineTotalCents");
}

export function calculateInvoiceTotals(input: InvoiceTotalsInput): InvoiceTotals {
  let subtotalCents = 0;
  for (const line of input.lines) {
    subtotalCents = assertSafeIntegerCents(
      subtotalCents + calculateLineTotalCents(line.quantity, line.unitPriceCents),
      "subtotalCents"
    );
  }
  const discountCents = clampDiscountCents(input.discountCents, subtotalCents);
  const taxableCents = subtotalCents - discountCents;
  const taxCents = calculateTaxCents(taxableCents, input.taxRateBps);
  const totalCents = assertSafeIntegerCents(taxableCents + taxCents, "totalCents");
  return {
    subtotalCents,
    discountCents,
    taxableCents,
    taxCents,
    totalCents,
  };
}

export function formatMoneyCents(
  cents: number,
  currency: string,
  locale = "en-US"
): string {
  const safeCents = assertSafeIntegerCents(cents, "cents");
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeCents / 100);
  } catch {
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeCents / 100);
    return `${currency} ${formatted}`;
  }
}

export function formatCentsForInput(cents: number): string {
  const safeCents = assertNonNegativeIntegerCents(cents, "cents");
  const whole = Math.floor(safeCents / 100);
  const fraction = String(safeCents % 100).padStart(2, "0");
  return `${whole}.${fraction}`;
}

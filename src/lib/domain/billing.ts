import { calculateInvoiceTotals, type InvoiceTotals } from "./money";

export type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export interface ClientRecord {
  readonly id: string;
  readonly companyId: string;
  readonly name: string;
  readonly phone?: string | undefined;
  readonly email?: string | undefined;
  readonly address?: string | undefined;
  readonly taxId?: string | undefined;
  readonly notes?: string | undefined;
  readonly archived: boolean;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface InvoiceLineRecord {
  readonly id: string;
  readonly companyId: string;
  readonly invoiceId: string;
  readonly itemId: string;
  readonly itemNameSnapshot: string;
  readonly unitSnapshot: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
  readonly lineTotalCents: number;
  readonly lineCogsCents: number;
}

export interface InvoiceRecord {
  readonly id: string;
  readonly companyId: string;
  readonly invoiceNumber: string;
  readonly clientId?: string | undefined;
  readonly clientNameSnapshot: string;
  readonly status: InvoiceStatus;
  readonly currency: string;
  readonly subtotalCents: number;
  readonly taxRateBps: number;
  readonly taxCents: number;
  readonly discountCents: number;
  readonly totalCents: number;
  readonly cogsCents: number;
  readonly notes?: string | undefined;
  readonly clientMutationId?: string | undefined;
  readonly issuedAt?: number | undefined;
  readonly paidAt?: number | undefined;
  readonly createdBy: string;
  readonly createdAt: number;
}

export interface ClientFormInput {
  readonly name: string;
  readonly phone?: string | undefined;
  readonly email?: string | undefined;
  readonly address?: string | undefined;
  readonly taxId?: string | undefined;
  readonly notes?: string | undefined;
}

export interface ValidatedClientPayload {
  readonly name: string;
  readonly phone: string | undefined;
  readonly email: string | undefined;
  readonly address: string | undefined;
  readonly taxId: string | undefined;
  readonly notes: string | undefined;
}

export type ClientFieldErrors = Partial<Record<"name" | "email", string>>;

export type ValidateClientResult =
  | { readonly ok: true; readonly value: ValidatedClientPayload }
  | { readonly ok: false; readonly fieldErrors: ClientFieldErrors };

export interface DraftInvoiceLine {
  readonly itemId: string;
  readonly itemName: string;
  readonly unit: string;
  readonly quantity: number;
  readonly availableStock: number;
  readonly unitPriceCents: number;
}

export type ValidateInvoiceDraftResult =
  | { readonly ok: true; readonly totals: InvoiceTotals }
  | { readonly ok: false; readonly error: string };

function normalizeOptional(raw: string | undefined): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function validateClientInput(input: ClientFormInput): ValidateClientResult {
  const fieldErrors: ClientFieldErrors = {};
  const name = input.name.trim();
  if (name.length < 2) {
    fieldErrors.name = "Client name must be at least 2 characters.";
  }
  const emailRaw = normalizeOptional(input.email);
  const email = emailRaw?.toLowerCase();
  if (email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = "Enter a valid email address.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }
  return {
    ok: true,
    value: {
      name,
      phone: normalizeOptional(input.phone),
      email,
      address: normalizeOptional(input.address),
      taxId: normalizeOptional(input.taxId),
      notes: normalizeOptional(input.notes),
    },
  };
}

export function formatNextInvoiceNumber(existingNumbers: readonly string[]): string {
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const match = /^INV-(\d+)$/.exec(num.trim());
    if (match !== null) {
      const seq = Number(match[1]);
      if (Number.isSafeInteger(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `INV-${String(maxSeq + 1).padStart(4, "0")}`;
}

export function validateInvoiceDraft(input: {
  readonly lines: readonly DraftInvoiceLine[];
  readonly discountCents: number;
  readonly taxRateBps: number;
}): ValidateInvoiceDraftResult {
  if (input.lines.length === 0) {
    return { ok: false, error: "Add at least one line item before issuing." };
  }
  for (const line of input.lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
      return { ok: false, error: `Quantity for ${line.itemName} must be positive.` };
    }
    if (line.quantity > line.availableStock) {
      return {
        ok: false,
        error: `${line.itemName} has only ${line.availableStock} ${line.unit} in stock.`,
      };
    }
  }
  const totals = calculateInvoiceTotals({
    lines: input.lines.map((line) => ({
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
    })),
    discountCents: input.discountCents,
    taxRateBps: input.taxRateBps,
  });
  return { ok: true, totals };
}

import { parseCsv, serializeCsv } from "./csv";
import { formatCentsForInput, parseMoneyToCents } from "./money";

export interface ItemRecord {
  readonly id: string;
  readonly companyId: string;
  readonly sku?: string | undefined;
  readonly name: string;
  readonly category: string;
  readonly unit: string;
  readonly salePriceCents: number;
  readonly lowStockThreshold: number;
  readonly quantityOnHand: number;
  readonly fifoValueCents: number;
  readonly notes?: string | undefined;
  readonly archived: boolean;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface StockLotRecord {
  readonly id: string;
  readonly companyId: string;
  readonly itemId: string;
  readonly quantityInitial: number;
  readonly quantityRemaining: number;
  readonly unitCostCents: number;
  readonly receivedAt: number;
  readonly reference?: string | undefined;
  readonly createdBy: string;
}

export type StockMovementType =
  | "in"
  | "out"
  | "adjustment"
  | "invoice_issue"
  | "invoice_void";

export interface StockMovementRecord {
  readonly id: string;
  readonly companyId: string;
  readonly itemId: string;
  readonly type: StockMovementType;
  readonly quantityDelta: number;
  readonly unitCostCents: number;
  readonly totalCostCents: number;
  readonly invoiceId?: string | undefined;
  readonly note?: string | undefined;
  readonly clientMutationId?: string | undefined;
  readonly createdBy: string;
  readonly createdAt: number;
}

export interface ItemFormInput {
  readonly name: string;
  readonly sku?: string | undefined;
  readonly category: string;
  readonly unit: string;
  readonly salePrice: string;
  readonly lowStockThreshold: string;
  readonly notes?: string | undefined;
}

export interface ValidatedItemPayload {
  readonly name: string;
  readonly sku: string | undefined;
  readonly category: string;
  readonly unit: string;
  readonly salePriceCents: number;
  readonly lowStockThreshold: number;
  readonly notes: string | undefined;
}

export type ItemFieldErrors = Partial<
  Record<"name" | "category" | "unit" | "salePrice" | "lowStockThreshold", string>
>;

export type ValidateItemResult =
  | { readonly ok: true; readonly value: ValidatedItemPayload }
  | { readonly ok: false; readonly fieldErrors: ItemFieldErrors };

export interface CsvImportRowError {
  readonly rowNumber: number;
  readonly message: string;
}

export type ParseItemsImportResult =
  | {
      readonly ok: true;
      readonly validRows: readonly ValidatedItemPayload[];
      readonly rowErrors: readonly CsvImportRowError[];
    }
  | { readonly ok: false; readonly error: string };

export const COMMON_UNITS = ["unit", "kg", "g", "L", "mL", "box", "pack", "bag"] as const;

function normalizeOptional(raw: string | undefined): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 0 || value > 1_000_000) {
    return null;
  }
  return value;
}

export function validateItemInput(input: ItemFormInput): ValidateItemResult {
  const fieldErrors: ItemFieldErrors = {};
  const name = input.name.trim();
  const category = input.category.trim();
  const unit = input.unit.trim();

  if (name.length < 2) {
    fieldErrors.name = "Item name must be at least 2 characters.";
  }
  if (category.length === 0) {
    fieldErrors.category = "Category is required.";
  }
  if (unit.length === 0) {
    fieldErrors.unit = "Unit is required.";
  }

  const price = parseMoneyToCents(input.salePrice);
  if (!price.ok) {
    fieldErrors.salePrice = "Enter a valid non-negative price (up to 2 decimals).";
  }

  const threshold = parseNonNegativeInt(input.lowStockThreshold);
  if (threshold === null) {
    fieldErrors.lowStockThreshold = "Threshold must be a whole number 0 or greater.";
  }

  if (Object.keys(fieldErrors).length > 0 || !price.ok || threshold === null) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    value: {
      name,
      sku: normalizeOptional(input.sku),
      category,
      unit,
      salePriceCents: price.cents,
      lowStockThreshold: threshold,
      notes: normalizeOptional(input.notes),
    },
  };
}

function findHeaderIndex(headers: readonly string[], candidates: readonly string[]): number {
  const normalized = headers.map((h) => h.trim().toLowerCase().replaceAll(" ", "_"));
  for (const candidate of candidates) {
    const idx = normalized.indexOf(candidate);
    if (idx >= 0) {
      return idx;
    }
  }
  return -1;
}

function readCell(row: readonly string[], index: number): string {
  if (index < 0) {
    return "";
  }
  return (row[index] ?? "").trim();
}

interface CsvColumnMap {
  readonly name: number;
  readonly sku: number;
  readonly category: number;
  readonly unit: number;
  readonly price: number;
  readonly threshold: number;
  readonly notes: number;
}

function parseImportRow(
  row: readonly string[],
  idx: CsvColumnMap,
  defaultThreshold: number
): ValidateItemResult {
  return validateItemInput({
    name: readCell(row, idx.name),
    sku: readCell(row, idx.sku),
    category: readCell(row, idx.category) || "General",
    unit: readCell(row, idx.unit) || "unit",
    salePrice: readCell(row, idx.price) || "0",
    lowStockThreshold: readCell(row, idx.threshold) || String(defaultThreshold),
    notes: readCell(row, idx.notes),
  });
}

export function parseItemsImportCsv(
  rawCsv: string,
  defaultThreshold: number
): ParseItemsImportResult {
  const parsed = parseCsv(rawCsv, { maxRows: 1000 });
  if (!parsed.ok) {
    return { ok: false, error: `Invalid CSV file (${parsed.reason}).` };
  }
  const idx: CsvColumnMap = {
    name: findHeaderIndex(parsed.headers, ["name", "item", "product", "nombre"]),
    sku: findHeaderIndex(parsed.headers, ["sku", "code", "codigo"]),
    category: findHeaderIndex(parsed.headers, ["category", "categoria"]),
    unit: findHeaderIndex(parsed.headers, ["unit", "unidad"]),
    price: findHeaderIndex(parsed.headers, ["sale_price", "price", "precio"]),
    threshold: findHeaderIndex(parsed.headers, ["low_stock_threshold", "threshold", "min_stock"]),
    notes: findHeaderIndex(parsed.headers, ["notes", "notas"]),
  };
  if (idx.name < 0) {
    return { ok: false, error: 'CSV must include a "name" column.' };
  }

  const validRows: ValidatedItemPayload[] = [];
  const rowErrors: CsvImportRowError[] = [];

  for (let i = 0; i < parsed.rows.length; i += 1) {
    const checked = parseImportRow(parsed.rows[i] ?? [], idx, defaultThreshold);
    if (checked.ok) {
      validRows.push(checked.value);
    } else {
      const firstError = Object.values(checked.fieldErrors)[0] ?? "Invalid row.";
      rowErrors.push({ rowNumber: i + 2, message: firstError });
    }
  }

  return { ok: true, validRows, rowErrors };
}

export function exportItemsToCsv(items: readonly ItemRecord[]): string {
  const headers = [
    "sku",
    "name",
    "category",
    "unit",
    "sale_price",
    "quantity_on_hand",
    "fifo_value",
    "low_stock_threshold",
    "archived",
    "notes",
  ];
  const rows = items.map((item) => [
    item.sku ?? "",
    item.name,
    item.category,
    item.unit,
    formatCentsForInput(item.salePriceCents),
    item.quantityOnHand,
    formatCentsForInput(item.fifoValueCents),
    item.lowStockThreshold,
    item.archived ? "yes" : "no",
    item.notes ?? "",
  ]);
  return serializeCsv(headers, rows);
}

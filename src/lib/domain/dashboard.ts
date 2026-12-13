import type { ClientRecord, InvoiceLineRecord, InvoiceRecord } from "./billing";
import type { ItemRecord, StockLotRecord, StockMovementRecord } from "./inventory";

export interface DailySalesPoint {
  readonly dayKey: string;
  readonly label: string;
  readonly salesCents: number;
  readonly cogsCents: number;
}

export interface DashboardMetrics {
  readonly totalInventoryValueCents: number;
  readonly activeItemCount: number;
  readonly lowStockItems: readonly ItemRecord[];
  readonly periodSalesCents: number;
  readonly periodCogsCents: number;
  readonly periodGrossMarginCents: number;
  readonly grossMarginPercent: number;
  readonly dailySeries: readonly DailySalesPoint[];
}

export interface WorkspaceBackupInput {
  readonly companyName: string;
  readonly exportedAt: number;
  readonly items: readonly ItemRecord[];
  readonly lots: readonly StockLotRecord[];
  readonly movements: readonly StockMovementRecord[];
  readonly clients: readonly ClientRecord[];
  readonly invoices: readonly InvoiceRecord[];
  readonly invoiceLines: readonly InvoiceLineRecord[];
}

const MS_PER_DAY = 86_400_000;

function toDayKey(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function buildDailySeries(
  validInvoices: readonly InvoiceRecord[],
  now: number
): readonly DailySalesPoint[] {
  const buckets = new Map<string, { salesCents: number; cogsCents: number }>();
  const points: DailySalesPoint[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayTs = now - offset * MS_PER_DAY;
    const key = toDayKey(dayTs);
    buckets.set(key, { salesCents: 0, cogsCents: 0 });
  }

  for (const inv of validInvoices) {
    const key = toDayKey(inv.issuedAt ?? inv.createdAt);
    const bucket = buckets.get(key);
    if (bucket !== undefined) {
      bucket.salesCents += inv.totalCents;
      bucket.cogsCents += inv.cogsCents;
    }
  }

  const formatter = new Intl.DateTimeFormat("en-US", { weekday: "short" });
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayTs = now - offset * MS_PER_DAY;
    const key = toDayKey(dayTs);
    const bucket = buckets.get(key) ?? { salesCents: 0, cogsCents: 0 };
    points.push({
      dayKey: key,
      label: formatter.format(dayTs),
      salesCents: bucket.salesCents,
      cogsCents: bucket.cogsCents,
    });
  }
  return points;
}

export function computeDashboardMetrics(
  items: readonly ItemRecord[],
  invoices: readonly InvoiceRecord[],
  periodDays = 30,
  now = Date.now()
): DashboardMetrics {
  const activeItems = items.filter((item) => !item.archived);
  const totalInventoryValueCents = activeItems.reduce(
    (sum, item) => sum + item.fifoValueCents,
    0
  );
  const lowStockItems = activeItems
    .filter((item) => item.quantityOnHand <= item.lowStockThreshold)
    .sort((a, b) => a.quantityOnHand - b.quantityOnHand);

  const periodCutoff = now - periodDays * MS_PER_DAY;
  const validInvoices = invoices.filter(
    (inv) =>
      inv.status !== "void" && (inv.issuedAt ?? inv.createdAt) >= periodCutoff
  );

  const periodSalesCents = validInvoices.reduce((sum, inv) => sum + inv.totalCents, 0);
  const periodCogsCents = validInvoices.reduce((sum, inv) => sum + inv.cogsCents, 0);
  const periodGrossMarginCents = periodSalesCents - periodCogsCents;
  const grossMarginPercent =
    periodSalesCents === 0
      ? 0
      : Math.round((periodGrossMarginCents / periodSalesCents) * 100);

  return {
    totalInventoryValueCents,
    activeItemCount: activeItems.length,
    lowStockItems,
    periodSalesCents,
    periodCogsCents,
    periodGrossMarginCents,
    grossMarginPercent,
    dailySeries: buildDailySeries(validInvoices, now),
  };
}

export function buildWorkspaceBackupJson(input: WorkspaceBackupInput): string {
  return JSON.stringify(
    {
      version: 1,
      app: "Activo",
      companyName: input.companyName,
      exportedAt: new Date(input.exportedAt).toISOString(),
      items: input.items,
      stockLots: input.lots,
      stockMovements: input.movements,
      clients: input.clients,
      invoices: input.invoices,
      invoiceLines: input.invoiceLines,
    },
    null,
    2
  );
}

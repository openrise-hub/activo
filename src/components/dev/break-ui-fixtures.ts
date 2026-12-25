import type {
  ClientRecord,
  InvoiceLineRecord,
  InvoiceRecord,
} from "@/lib/domain/billing";
import type {
  ItemRecord,
  StockLotRecord,
  StockMovementRecord,
} from "@/lib/domain/inventory";
import type { PersistedWorkspaceState } from "@/lib/workspace/reducer";

export type StressPreset = "demo" | "worst" | "empty" | "one" | "thousand";

export interface StressFixtureBundle {
  readonly workspaces: PersistedWorkspaceState;
  readonly inventory: {
    readonly items: readonly ItemRecord[];
    readonly lots: readonly StockLotRecord[];
    readonly movements: readonly StockMovementRecord[];
  };
  readonly billing: {
    readonly clients: readonly ClientRecord[];
    readonly invoices: readonly InvoiceRecord[];
    readonly invoiceLines: readonly InvoiceLineRecord[];
  };
}

const CO = "co_stress";
const DAY = 86_400_000;
const CATEGORIES = ["Grains", "Pantry", "Produce"] as const;

function makeWorkspace(now: number, name = "Barrio Verde Co-op"): PersistedWorkspaceState {
  return {
    activeCompanyId: CO,
    companies: [{
      id: CO,
      name,
      slug: "barrio-verde-co-op",
      currency: "USD",
      defaultTaxRateBps: 700,
      defaultLowStockThreshold: 8,
      address: "142 Market Lane, Community Center",
      phone: "555-0142",
      taxId: "COOP-8821",
      createdAt: now - 10 * DAY,
    }],
    members: [{
      id: "mem_1",
      companyId: CO,
      userId: "user_owner",
      name: "Rosa Alvarez",
      email: "rosa@barrioverde.org",
      role: "owner",
      createdAt: now - 10 * DAY,
    }],
  };
}

function makeItem(
  now: number,
  overrides: Pick<ItemRecord, "id" | "name" | "category" | "unit" | "salePriceCents" | "lowStockThreshold" | "quantityOnHand" | "fifoValueCents"> & { readonly sku?: string }
): ItemRecord {
  return {
    companyId: CO,
    archived: false,
    createdAt: now - 5 * DAY,
    updatedAt: now - DAY,
    ...overrides,
  };
}

function makeInvoice(
  now: number,
  params: {
    readonly id: string;
    readonly invoiceNumber: string;
    readonly clientNameSnapshot: string;
    readonly subtotalCents: number;
    readonly taxRateBps: number;
    readonly status: InvoiceRecord["status"];
    readonly clientId?: string;
  }
): InvoiceRecord {
  const taxCents = Math.round((params.subtotalCents * params.taxRateBps) / 10_000);
  return {
    id: params.id,
    companyId: CO,
    invoiceNumber: params.invoiceNumber,
    ...(params.clientId !== undefined ? { clientId: params.clientId } : {}),
    clientNameSnapshot: params.clientNameSnapshot,
    status: params.status,
    currency: "USD",
    taxRateBps: params.taxRateBps,
    subtotalCents: params.subtotalCents,
    discountCents: 0,
    taxCents,
    totalCents: params.subtotalCents + taxCents,
    cogsCents: Math.round(params.subtotalCents * 0.55),
    issuedAt: now - DAY,
    ...(params.status === "paid" ? { paidAt: now - DAY } : {}),
    createdBy: "rosa",
    createdAt: now - DAY,
  };
}

function buildOneFixture(now: number): StressFixtureBundle {
  const item = makeItem(now, {
    id: "itm_1",
    sku: "GRN-001",
    name: "Black Beans 1kg",
    category: "Grains",
    unit: "kg",
    salePriceCents: 350,
    lowStockThreshold: 5,
    quantityOnHand: 3,
    fifoValueCents: 510,
  });
  const lot: StockLotRecord = {
    id: "lot_1",
    companyId: CO,
    itemId: item.id,
    quantityInitial: 3,
    quantityRemaining: 3,
    unitCostCents: 170,
    receivedAt: now - 3 * DAY,
    createdBy: "rosa",
  };
  const mov: StockMovementRecord = {
    id: "mov_1",
    companyId: CO,
    itemId: item.id,
    type: "in",
    quantityDelta: 3,
    unitCostCents: 170,
    totalCostCents: 510,
    createdAt: now - 3 * DAY,
    createdBy: "rosa",
  };
  const line: InvoiceLineRecord = {
    id: "line_1",
    companyId: CO,
    invoiceId: "inv_1",
    itemId: item.id,
    itemNameSnapshot: item.name,
    unitSnapshot: item.unit,
    quantity: 1,
    unitPriceCents: 350,
    lineTotalCents: 350,
    lineCogsCents: 170,
  };
  return {
    workspaces: makeWorkspace(now, "Corner Pantry"),
    inventory: { items: [item], lots: [lot], movements: [mov] },
    billing: {
      clients: [{
        id: "cli_1",
        companyId: CO,
        name: "Comedor Sur",
        phone: "555-0199",
        archived: false,
        createdAt: now - 2 * DAY,
        updatedAt: now - DAY,
      }],
      invoices: [
        makeInvoice(now, {
          id: "inv_1",
          invoiceNumber: "INV-0001",
          clientNameSnapshot: "Comedor Sur",
          subtotalCents: 350,
          taxRateBps: 700,
          status: "issued",
          clientId: "cli_1",
        }),
      ],
      invoiceLines: [line],
    },
  };
}

function buildWorstCaseFixture(now: number): StressFixtureBundle {
  const longClient = "Asociacion Comunitaria de Abastecimiento y Distribucion Solidaria del Sur";
  return {
    workspaces: makeWorkspace(
      now,
      "Regional Neighborhood Food Distribution Cooperative and Pantry Collective"
    ),
    inventory: {
      items: [
        makeItem(now, {
          id: "itm_w1",
          sku: "SKU-LONG-UNBREAKABLE-IDENTIFIER-2026-COOPERATIVE-BATCH-998877665544332211",
          name: "Extra Virgin Cold Pressed Highland Cooperative Olive Oil Reserve Edition Bottle 1000ml",
          category: "Specialty Imported Pantry Goods",
          unit: "case",
          salePriceCents: 12_500_00,
          lowStockThreshold: 999,
          quantityOnHand: 0,
          fifoValueCents: 0,
        }),
        makeItem(now, {
          id: "itm_w2",
          name: "Salt",
          category: "Pantry",
          unit: "kg",
          salePriceCents: 99,
          lowStockThreshold: 100,
          quantityOnHand: 98_765,
          fifoValueCents: 49_382_50,
        }),
      ],
      lots: [],
      movements: [{
        id: "mov_w1",
        companyId: CO,
        itemId: "itm_w1",
        type: "adjustment",
        quantityDelta: -42,
        unitCostCents: 9000,
        totalCostCents: 378_000,
        note: "Damaged_during_unloading_without_line_breaks_REF_20261225_ABCDEFGHIJKLMN",
        createdAt: now - DAY,
        createdBy: "rosa",
      }],
    },
    billing: {
      clients: [{
        id: "cli_w1",
        companyId: CO,
        name: longClient,
        email: "procurement.coordinator.community.distribution@regional-neighborhood-food-cooperative.example.org",
        phone: "+58-212-555-0199-EXT-4402",
        archived: false,
        createdAt: now - 5 * DAY,
        updatedAt: now - DAY,
      }],
      invoices: [
        makeInvoice(now, {
          id: "inv_w1",
          invoiceNumber: "INV-99999",
          clientNameSnapshot: longClient,
          subtotalCents: 12_500_000,
          taxRateBps: 1600,
          status: "issued",
          clientId: "cli_w1",
        }),
      ],
      invoiceLines: [],
    },
  };
}

function buildThousandFixture(now: number): StressFixtureBundle {
  const items = Array.from({ length: 1000 }, (_, i) => {
    const qty = i % 15 === 0 ? 0 : (i % 40) + 1;
    const cost = 100 + (i % 10) * 25;
    return makeItem(now, {
      id: `itm_t_${i}`,
      sku: `SKU-${String(i + 1).padStart(4, "0")}`,
      name: `Co-op Staple Item #${i + 1}`,
      category: CATEGORIES[i % CATEGORIES.length] ?? "General",
      unit: i % 2 === 0 ? "kg" : "unit",
      salePriceCents: cost + 150,
      lowStockThreshold: 5,
      quantityOnHand: qty,
      fifoValueCents: qty * cost,
    });
  });
  return {
    workspaces: makeWorkspace(now, "Central Wholesale Co-op"),
    inventory: { items, lots: [], movements: [] },
    billing: { clients: [], invoices: [], invoiceLines: [] },
  };
}

function buildDemoFixture(now: number): StressFixtureBundle {
  const base = buildOneFixture(now);
  const oil = makeItem(now, {
    id: "itm_2",
    sku: "PAN-004",
    name: "Olive Oil 500ml",
    category: "Pantry",
    unit: "btl",
    salePriceCents: 890,
    lowStockThreshold: 6,
    quantityOnHand: 18,
    fifoValueCents: 9900,
  });
  const honey = makeItem(now, {
    id: "itm_3",
    sku: "LOC-009",
    name: "Raw Wildflower Honey",
    category: "Local Farm",
    unit: "jar",
    salePriceCents: 720,
    lowStockThreshold: 5,
    quantityOnHand: 3,
    fifoValueCents: 1350,
  });
  return {
    workspaces: makeWorkspace(now),
    inventory: {
      items: [...base.inventory.items, oil, honey],
      lots: base.inventory.lots,
      movements: base.inventory.movements,
    },
    billing: {
      clients: [
        ...base.billing.clients,
        {
          id: "cli_2",
          companyId: CO,
          name: "Carmen Herrera",
          email: "carmen@example.org",
          phone: "555-0188",
          archived: false,
          createdAt: now - 4 * DAY,
          updatedAt: now - DAY,
        },
      ],
      invoices: [
        ...base.billing.invoices,
        makeInvoice(now, {
          id: "inv_2",
          invoiceNumber: "INV-0002",
          clientNameSnapshot: "Carmen Herrera",
          subtotalCents: 1780,
          taxRateBps: 700,
          status: "paid",
          clientId: "cli_2",
        }),
      ],
      invoiceLines: base.billing.invoiceLines,
    },
  };
}

export function buildStressFixture(
  preset: StressPreset,
  now = Date.now()
): StressFixtureBundle {
  switch (preset) {
    case "empty":
      return {
        workspaces: makeWorkspace(now),
        inventory: { items: [], lots: [], movements: [] },
        billing: { clients: [], invoices: [], invoiceLines: [] },
      };
    case "one":
      return buildOneFixture(now);
    case "worst":
      return buildWorstCaseFixture(now);
    case "thousand":
      return buildThousandFixture(now);
    case "demo":
      return buildDemoFixture(now);
  }
}

"use client";

import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { Download, Plus, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { OnboardingScreen } from "@/components/company/onboarding-screen";
import { CsvImportDialog } from "@/components/items/csv-import-dialog";
import { ItemDialog } from "@/components/items/item-dialog";
import {
  filterItems,
  ItemsFiltersBar,
  type StockFilter,
} from "@/components/items/items-filters";
import { ItemsTable } from "@/components/items/items-table";
import { TableScreenSkeleton } from "@/components/ui/screen-skeleton";
import { exportItemsToCsv, type ItemRecord } from "@/lib/domain/inventory";
import { formatPluralCount } from "@/lib/i18n/plural";
import { useInventory } from "@/lib/workspace/inventory-store";
import { useWorkspace } from "@/lib/workspace/store";

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function parseStockFilter(value: string | null): StockFilter {
  if (value === "low" || value === "out" || value === "archived") {
    return value;
  }
  return "active";
}

function setOrDeleteParam(
  params: URLSearchParams,
  key: string,
  value: string | undefined,
  emptyValue: string
): void {
  if (value === undefined) {
    return;
  }
  if (value === emptyValue) {
    params.delete(key);
  } else {
    params.set(key, value);
  }
}

function buildItemsUrl(
  current: string,
  patch: { readonly q?: string; readonly category?: string; readonly status?: StockFilter }
): string {
  const next = new URLSearchParams(current);
  setOrDeleteParam(next, "q", patch.q, "");
  setOrDeleteParam(next, "category", patch.category, "all");
  setOrDeleteParam(next, "status", patch.status, "active");
  const qs = next.toString();
  return qs.length > 0 ? `/items?${qs}` : "/items";
}

function ItemsHeader({
  companyName,
  activeCount,
  onExport,
  onOpenImport,
  onAddNew,
}: {
  readonly companyName: string;
  readonly activeCount: number;
  readonly onExport: () => void;
  readonly onOpenImport: () => void;
  readonly onAddNew: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 id="items-heading" className="text-2xl font-semibold tracking-tight">
          Items Catalog
        </h1>
        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
          {formatPluralCount(activeCount, "active item", "active items")} in{" "}
          {companyName}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={onExport} className="activo-btn-secondary">
          <Download aria-hidden="true" className="h-4 w-4" />
          <span>Export CSV</span>
        </Button>
        <Button onClick={onOpenImport} className="activo-btn-secondary">
          <Upload aria-hidden="true" className="h-4 w-4" />
          <span>Import CSV</span>
        </Button>
        <Button onClick={onAddNew} className="activo-btn-primary">
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>Add Item</span>
        </Button>
      </div>
    </header>
  );
}

export function ItemsScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hydrated, activeCompany } = useWorkspace();
  const { items, createItem, updateItem, setItemArchived, bulkImportItems } =
    useInventory();

  const search = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "all";
  const stockFilter = parseStockFilter(searchParams.get("status"));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))).sort(),
    [items]
  );
  const filteredItems = useMemo(
    () => filterItems(items, search, category, stockFilter),
    [items, search, category, stockFilter]
  );

  if (!hydrated) {
    return <TableScreenSkeleton label="Loading items" />;
  }
  if (activeCompany === null) {
    return <OnboardingScreen redirectToHome={false} />;
  }
  const replaceQuery = (patch: { q?: string; category?: string; status?: StockFilter }) =>
    router.replace(buildItemsUrl(searchParams.toString(), patch), { scroll: false });

  return (
    <section aria-labelledby="items-heading" className="space-y-5">
      <ItemsHeader
        companyName={activeCompany.name}
        activeCount={items.filter((i) => !i.archived).length}
        onExport={() => {
          downloadTextFile(`${activeCompany.slug}-items.csv`, exportItemsToCsv(items));
          toast.success("CSV exported.");
        }}
        onOpenImport={() => setImportOpen(true)}
        onAddNew={() => { setEditingItem(null); setDialogOpen(true); }}
      />
      <ItemsFiltersBar
        search={search}
        category={category}
        stockFilter={stockFilter}
        categories={categories}
        onSearch={(q) => replaceQuery({ q })}
        onCategory={(nextCat) => replaceQuery({ category: nextCat })}
        onStockFilter={(status) => replaceQuery({ status })}
      />
      <ItemsTable
        items={filteredItems}
        currency={activeCompany.currency}
        onEdit={(item) => { setEditingItem(item); setDialogOpen(true); }}
        onToggleArchive={(item) => {
          setItemArchived(item.id, !item.archived);
          toast.success(item.archived ? "Item restored." : "Item archived.");
        }}
      />
      {dialogOpen && (
        <ItemDialog
          key={editingItem?.id ?? "new"}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          initialItem={editingItem}
          defaultThreshold={activeCompany.defaultLowStockThreshold}
          currency={activeCompany.currency}
          onSave={(payload) => {
            const res = editingItem === null ? createItem(payload) : updateItem(editingItem.id, payload);
            if (!res.ok) {
              return res.error;
            }
            toast.success(editingItem === null ? "Item created." : "Item updated.");
            return null;
          }}
        />
      )}
      <CsvImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        currency={activeCompany.currency}
        defaultThreshold={activeCompany.defaultLowStockThreshold}
        onImport={(rows) => toast.success(`Imported ${formatPluralCount(bulkImportItems(rows), "item", "items")}.`)}
      />
    </section>
  );
}

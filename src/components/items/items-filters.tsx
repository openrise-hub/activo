"use client";

import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Check, ChevronDown, Search } from "lucide-react";
import type { ItemRecord } from "@/lib/domain/inventory";

export type StockFilter = "active" | "low" | "out" | "archived";

function matchesStockFilter(item: ItemRecord, stockFilter: StockFilter): boolean {
  switch (stockFilter) {
    case "archived":
      return item.archived;
    case "active":
      return !item.archived;
    case "low":
      return !item.archived && item.quantityOnHand <= item.lowStockThreshold;
    case "out":
      return !item.archived && item.quantityOnHand === 0;
  }
}

function matchesSearchQuery(item: ItemRecord, queryText: string): boolean {
  if (queryText.length === 0) {
    return true;
  }
  return (
    item.name.toLowerCase().includes(queryText) ||
    item.category.toLowerCase().includes(queryText) ||
    (item.sku?.toLowerCase().includes(queryText) ?? false)
  );
}

export function filterItems(
  items: readonly ItemRecord[],
  search: string,
  category: string,
  stockFilter: StockFilter
): readonly ItemRecord[] {
  const queryText = search.trim().toLowerCase();
  return items.filter(
    (item) =>
      matchesStockFilter(item, stockFilter) &&
      (category === "all" || item.category === category) &&
      matchesSearchQuery(item, queryText)
  );
}

function FilterSelect({
  ariaLabel,
  value,
  options,
  onChange,
}: {
  readonly ariaLabel: string;
  readonly value: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly onChange: (value: string) => void;
}) {
  return (
    <Select
      items={[...options]}
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") {
          onChange(next);
        }
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className="activo-focusable flex h-10 min-w-[10rem] items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
      >
        <SelectValue />
        <ChevronDown aria-hidden="true" className="h-4 w-4 text-[var(--text-secondary)]" />
      </SelectTrigger>
      <SelectContent className="z-50 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-lg">
        {options.map((opt) => (
          <SelectItem
            key={opt.value}
            value={opt.value}
            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm data-highlighted:bg-[var(--bg-subtle)]"
          >
            <span>{opt.label}</span>
            <SelectItemIndicator>
              <Check aria-hidden="true" className="h-4 w-4 text-[var(--accent-primary)]" />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const STOCK_FILTER_OPTIONS: readonly { readonly value: StockFilter; readonly label: string }[] = [
  { value: "active", label: "Active items" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
  { value: "archived", label: "Archived" },
];

export function ItemsFiltersBar({
  search,
  category,
  stockFilter,
  categories,
  onSearch,
  onCategory,
  onStockFilter,
}: {
  readonly search: string;
  readonly category: string;
  readonly stockFilter: StockFilter;
  readonly categories: readonly string[];
  readonly onSearch: (value: string) => void;
  readonly onCategory: (value: string) => void;
  readonly onStockFilter: (value: StockFilter) => void;
}) {
  const categoryOptions = [
    { value: "all", label: "All categories" },
    ...categories.map((cat) => ({ value: cat, label: cat })),
  ];

  return (
    <div className="grid gap-2.5 sm:grid-cols-[1fr_auto_auto]">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
        />
        <Input
          aria-label="Search items"
          autoComplete="off"
          value={search}
          onValueChange={onSearch}
          placeholder="Search name, SKU, or category…"
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-9 pr-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:text-sm"
        />
      </div>

      <FilterSelect
        ariaLabel="Filter by category"
        value={category}
        options={categoryOptions}
        onChange={onCategory}
      />

      <FilterSelect
        ariaLabel="Filter by stock status"
        value={stockFilter}
        options={STOCK_FILTER_OPTIONS}
        onChange={(next) => {
          if (next === "active" || next === "low" || next === "out" || next === "archived") {
            onStockFilter(next);
          }
        }}
      />
    </div>
  );
}

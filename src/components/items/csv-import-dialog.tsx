"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Textarea } from "@ui-sdk/react/textarea";
import { Upload, X } from "lucide-react";
import { useMemo, useState, type ChangeEvent } from "react";
import {
  parseItemsImportCsv,
  type ParseItemsImportResult,
  type ValidatedItemPayload,
} from "@/lib/domain/inventory";
import { formatMoneyCents } from "@/lib/domain/money";
import { formatPluralCount } from "@/lib/i18n/plural";

interface CsvImportDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly currency: string;
  readonly defaultThreshold: number;
  readonly onImport: (rows: readonly ValidatedItemPayload[]) => void;
}

const SAMPLE_CSV =
  "name,sku,category,unit,sale_price,low_stock_threshold\nBlack Beans 1kg,GRN-01,Grains,kg,2.80,10\nCorn Flour 1kg,PNT-02,Pantry,kg,1.95,12";

function CsvPreviewPanel({
  preview,
  currency,
}: {
  readonly preview: ParseItemsImportResult | null;
  readonly currency: string;
}) {
  if (preview === null) {
    return null;
  }
  if (!preview.ok) {
    return (
      <p
        role="alert"
        className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
      >
        {preview.error}
      </p>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3.5 text-xs">
      <p className="font-semibold">
        Ready to import {formatPluralCount(preview.validRows.length, "item", "items")}
        {preview.rowErrors.length > 0
          ? ` (${formatPluralCount(preview.rowErrors.length, "row", "rows")} skipped)`
          : ""}
      </p>
      {preview.validRows.slice(0, 5).map((row) => (
        <div
          key={`${row.name}-${row.sku ?? row.category}`}
          className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5"
        >
          <span className="truncate font-medium">{row.name}</span>
          <span className="font-mono tabular-nums text-[var(--text-secondary)]">
            {formatMoneyCents(row.salePriceCents, currency)} / {row.unit}
          </span>
        </div>
      ))}
      {preview.rowErrors.length > 0 && (
        <ul className="space-y-1 text-[var(--status-danger)]">
          {preview.rowErrors.slice(0, 4).map((err) => (
            <li key={err.rowNumber}>
              Row {err.rowNumber}: {err.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CsvFileToolbar({
  onLoadFile,
  onLoadSample,
}: {
  readonly onLoadFile: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onLoadSample: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="activo-btn-secondary cursor-pointer text-xs">
        <Upload aria-hidden="true" className="h-3.5 w-3.5" />
        <span>Choose CSV File</span>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={onLoadFile}
          className="sr-only"
        />
      </label>
      <Button onClick={onLoadSample} className="activo-btn-secondary text-xs">
        <span>Load Example</span>
      </Button>
    </div>
  );
}

export function CsvImportDialog({
  open,
  onOpenChange,
  currency,
  defaultThreshold,
  onImport,
}: CsvImportDialogProps) {
  const [csvText, setCsvText] = useState("");
  const preview = useMemo(
    () =>
      csvText.trim().length === 0
        ? null
        : parseItemsImportCsv(csvText, defaultThreshold),
    [csvText, defaultThreshold]
  );

  function handleFileUpload(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  const canImport = preview !== null && preview.ok && preview.validRows.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="fixed inset-0 z-50 bg-black/45" />
      <DialogContent className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(94vw,38rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle className="text-lg font-semibold tracking-tight">
              Import Items from CSV
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Columns: name, sku, category, unit, sale_price, low_stock_threshold.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close CSV import dialog"
            className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </DialogClose>
        </div>

        <div className="mt-4 space-y-4">
          <CsvFileToolbar
            onLoadFile={handleFileUpload}
            onLoadSample={() => setCsvText(SAMPLE_CSV)}
          />

          <Field name="csvPayload">
            <FieldLabel className="mb-1 block text-xs font-medium">
              CSV Content
            </FieldLabel>
            <Textarea
              rows={5}
              value={csvText}
              onValueChange={setCsvText}
              placeholder="name,sku,category,unit,sale_price,low_stock_threshold…"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 font-mono text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:text-xs"
            />
          </Field>

          <CsvPreviewPanel preview={preview} currency={currency} />

          <div className="flex justify-end gap-2">
            <DialogClose className="activo-btn-secondary">Cancel</DialogClose>
            <Button
              disabled={!canImport}
              onClick={() => {
                if (preview !== null && preview.ok && preview.validRows.length > 0) {
                  onImport(preview.validRows);
                  setCsvText("");
                  onOpenChange(false);
                }
              }}
              className="activo-btn-primary disabled:opacity-50"
            >
              <span>Import Valid Rows</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

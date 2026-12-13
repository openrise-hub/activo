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
import { Printer, X } from "lucide-react";
import type { InvoiceLineRecord, InvoiceRecord } from "@/lib/domain/billing";
import { formatMoneyCents } from "@/lib/domain/money";
import type { CompanyRecord } from "@/lib/workspace/types";

interface ReceiptDialogProps {
  readonly company: CompanyRecord;
  readonly invoice: InvoiceRecord;
  readonly lines: readonly InvoiceLineRecord[];
  readonly onClose: () => void;
}

function ReceiptBody({
  company,
  invoice,
  lines,
}: {
  readonly company: CompanyRecord;
  readonly invoice: InvoiceRecord;
  readonly lines: readonly InvoiceLineRecord[];
}) {
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(invoice.issuedAt ?? invoice.createdAt);

  return (
    <div className="space-y-4 font-mono text-xs">
      <header className="border-b border-dashed border-[var(--border-strong)] pb-3 text-center">
        <p className="text-base font-bold tracking-tight">{company.name}</p>
        {company.taxId !== undefined && <p>Tax ID: {company.taxId}</p>}
        {company.address !== undefined && <p>{company.address}</p>}
        {company.phone !== undefined && <p>{company.phone}</p>}
      </header>

      <div className="flex justify-between gap-2 text-[0.75rem]">
        <div>
          <p className="font-semibold">{invoice.invoiceNumber}</p>
          <p className="text-[var(--text-secondary)]">{dateLabel}</p>
        </div>
        <div className="text-right">
          <p className="font-semibold">{invoice.clientNameSnapshot}</p>
          <p className="uppercase text-[var(--text-secondary)]">{invoice.status}</p>
        </div>
      </div>

      <table className="w-full border-collapse tabular-nums">
        <thead>
          <tr className="border-y border-dashed border-[var(--border-strong)] text-[0.6875rem]">
            <th className="py-1.5 text-left">Item</th>
            <th className="py-1.5 text-right">Qty</th>
            <th className="py-1.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {lines.map((line) => (
            <tr key={line.id}>
              <td className="py-1.5 pr-2">
                <p className="font-medium">{line.itemNameSnapshot}</p>
                <p className="text-[0.6875rem] text-[var(--text-secondary)]">
                  @ {formatMoneyCents(line.unitPriceCents, invoice.currency)} / {line.unitSnapshot}
                </p>
              </td>
              <td className="py-1.5 text-right">{line.quantity}</td>
              <td className="py-1.5 text-right">
                {formatMoneyCents(line.lineTotalCents, invoice.currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-1 border-t border-dashed border-[var(--border-strong)] pt-3 tabular-nums">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatMoneyCents(invoice.subtotalCents, invoice.currency)}</span>
        </div>
        {invoice.discountCents > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span>-{formatMoneyCents(invoice.discountCents, invoice.currency)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Tax ({(invoice.taxRateBps / 100).toFixed(2)}%)</span>
          <span>{formatMoneyCents(invoice.taxCents, invoice.currency)}</span>
        </div>
        <div className="flex justify-between border-t border-[var(--border-strong)] pt-1.5 text-sm font-bold">
          <span>Total</span>
          <span>{formatMoneyCents(invoice.totalCents, invoice.currency)}</span>
        </div>
      </div>

      {invoice.notes !== undefined && (
        <p className="border-t border-dashed border-[var(--border-strong)] pt-2 text-center text-[0.6875rem] text-[var(--text-secondary)]">
          {invoice.notes}
        </p>
      )}
    </div>
  );
}

export function ReceiptDialog({
  company,
  invoice,
  lines,
  onClose,
}: ReceiptDialogProps) {
  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogBackdrop className="no-print fixed inset-0 z-50 bg-black/45" />
      <DialogContent className="receipt-sheet fixed left-1/2 top-1/2 z-50 max-h-[92dvh] w-[min(94vw,26rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl print:static print:max-h-none print:w-full print:translate-x-0 print:translate-y-0 print:border-0 print:shadow-none">
        <div className="no-print mb-4 flex items-center justify-between gap-2">
          <DialogTitle className="text-sm font-semibold">
            Receipt {invoice.invoiceNumber}
          </DialogTitle>
          <div className="flex items-center gap-1.5">
            <Button
              onClick={() => window.print()}
              className="activo-btn-primary h-8 px-3 text-xs"
            >
              <Printer aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Print</span>
            </Button>
            <DialogClose
              aria-label="Close receipt dialog"
              className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </DialogClose>
          </div>
        </div>
        <DialogDescription className="sr-only">
          Printable receipt for invoice {invoice.invoiceNumber}
        </DialogDescription>
        <ReceiptBody company={company} invoice={invoice} lines={lines} />
      </DialogContent>
    </Dialog>
  );
}

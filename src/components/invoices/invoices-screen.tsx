"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { Tabs, TabsList, TabsTab } from "@ui-sdk/react/tabs";
import { toast } from "@ui-sdk/react/toast";
import { Ban, CheckCircle2, ChevronRight, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { OnboardingScreen } from "@/components/company/onboarding-screen";
import { CreateInvoiceDrawer } from "@/components/invoices/create-invoice-drawer";
import { ReceiptDialog } from "@/components/invoices/receipt-dialog";
import { TableScreenSkeleton } from "@/components/ui/screen-skeleton";
import type { InvoiceRecord, InvoiceStatus } from "@/lib/domain/billing";
import { formatMoneyCents } from "@/lib/domain/money";
import { formatPluralCount } from "@/lib/i18n/plural";
import { useBilling } from "@/lib/workspace/billing-store";
import { useInventory } from "@/lib/workspace/inventory-store";
import { useWorkspace } from "@/lib/workspace/store";

type InvoiceFilter = "all" | "issued" | "paid" | "void";

function parseInvoiceFilter(value: string | null): InvoiceFilter {
  if (value === "issued" || value === "paid" || value === "void") {
    return value;
  }
  return "all";
}

function InvoiceStatusCell({ status }: { readonly status: InvoiceStatus }) {
  switch (status) {
    case "paid":
      return <span className="text-xs text-[var(--text-secondary)]">Paid</span>;
    case "void":
      return (
        <span className="inline-flex whitespace-nowrap rounded-full bg-[var(--status-danger-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-danger)]">
          Void
        </span>
      );
    case "issued":
    case "draft":
      return (
        <span className="inline-flex whitespace-nowrap rounded-full bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs font-medium text-[var(--status-warning)]">
          Issued
        </span>
      );
  }
}

function InvoiceRowActions({
  invoice,
  onMarkPaid,
  onVoid,
}: {
  readonly invoice: InvoiceRecord;
  readonly onMarkPaid: () => void;
  readonly onVoid: () => void;
}) {
  return (
    <div className="relative z-10 flex items-center justify-end gap-1.5">
      {invoice.status === "issued" && (
        <Button
          aria-label={`Mark ${invoice.invoiceNumber} paid`}
          onClick={onMarkPaid}
          className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--status-success)] hover:bg-[var(--status-success-bg)] sm:h-8 sm:w-8"
        >
          <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
        </Button>
      )}
      {invoice.status !== "void" && (
        <AlertDialog>
          <AlertDialogTrigger
            aria-label={`Void ${invoice.invoiceNumber}`}
            className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] sm:h-8 sm:w-8"
          >
            <Ban aria-hidden="true" className="h-3.5 w-3.5" />
          </AlertDialogTrigger>
          <AlertDialogBackdrop className="fixed inset-0 z-50 bg-black/45" />
          <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <AlertDialogTitle className="text-base font-semibold">
              Void {invoice.invoiceNumber}?
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-2 text-sm text-[var(--text-secondary)]">
              Voiding restores sold quantities back into FIFO stock lots and logs a reversal movement.
            </AlertDialogDescription>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialogClose className="activo-btn-secondary">Cancel</AlertDialogClose>
              <AlertDialogClose
                value="confirm"
                data-agent-confirm={`Void invoice ${invoice.invoiceNumber}`}
                onClick={onVoid}
                className="activo-btn-primary bg-[var(--status-danger)] text-white"
              >
                Confirm Void
              </AlertDialogClose>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <ChevronRight
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
      />
    </div>
  );
}

function InvoiceRow({
  invoice,
  onPrint,
  onMarkPaid,
  onVoid,
}: {
  readonly invoice: InvoiceRecord;
  readonly onPrint: () => void;
  readonly onMarkPaid: () => void;
  readonly onVoid: () => void;
}) {
  return (
    <tr className="activo-list-row activo-row-interactive relative [transform:translateZ(0)]">
      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold">
        <button
          type="button"
          onClick={onPrint}
          aria-label={`Receipt for ${invoice.invoiceNumber}`}
          className="activo-focusable min-h-[28px] text-left after:absolute after:inset-0"
        >
          {invoice.invoiceNumber}
        </button>
      </td>
      <td className="wrap-anywhere px-4 py-3">{invoice.clientNameSnapshot}</td>
      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
        {new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
        }).format(invoice.issuedAt ?? invoice.createdAt)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium tabular-nums">
        {formatMoneyCents(invoice.totalCents, invoice.currency)}
      </td>
      <td className="px-4 py-3">
        <InvoiceStatusCell status={invoice.status} />
      </td>
      <td className="px-4 py-3">
        <InvoiceRowActions
          invoice={invoice}
          onMarkPaid={onMarkPaid}
          onVoid={onVoid}
        />
      </td>
    </tr>
  );
}

function InvoicesTable({
  invoices,
  onPrint,
  onMarkPaid,
  onVoid,
}: {
  readonly invoices: readonly InvoiceRecord[];
  readonly onPrint: (invoice: InvoiceRecord) => void;
  readonly onMarkPaid: (invoiceId: string) => void;
  readonly onVoid: (invoiceId: string) => void;
}) {
  if (invoices.length === 0) {
    return (
      <div className="activo-card p-8 text-center text-sm text-[var(--text-secondary)]">
        No invoices match this filter yet.
      </div>
    );
  }
  return (
    <div className="activo-card relative overflow-x-auto">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
            <th className="px-4 py-3">Invoice</th>
            <th className="px-4 py-3">Client</th>
            <th className="px-4 py-3">Date</th>
            <th className="px-4 py-3 text-right">Total</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {invoices.map((invoice) => (
            <InvoiceRow
              key={invoice.id}
              invoice={invoice}
              onPrint={() => onPrint(invoice)}
              onMarkPaid={() => onMarkPaid(invoice.id)}
              onVoid={() => onVoid(invoice.id)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InvoiceStatusFilterTabs({
  filter,
  onChange,
}: {
  readonly filter: InvoiceFilter;
  readonly onChange: (next: InvoiceFilter) => void;
}) {
  return (
    <Tabs
      value={filter}
      onValueChange={(next) => {
        if (next === "all" || next === "issued" || next === "paid" || next === "void") {
          onChange(next);
        }
      }}
    >
      <TabsList
        aria-label="Filter invoices by status"
        className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
      >
        {(["all", "issued", "paid", "void"] as const).map((status) => (
          <TabsTab
            key={status}
            value={status}
            className="activo-focusable min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium capitalize text-[var(--text-secondary)] data-selected:bg-[var(--bg-surface)] data-selected:text-[var(--text-primary)]"
          >
            {status}
          </TabsTab>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function InvoicesScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hydrated, activeCompany } = useWorkspace();
  const { items } = useInventory();
  const { clients, invoices, invoiceLines, markInvoicePaid, voidInvoice } =
    useBilling();
  const filter = parseInvoiceFilter(searchParams.get("status"));
  const [createOpen, setCreateOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<InvoiceRecord | null>(null);

  const filteredInvoices = useMemo(
    () => (filter === "all" ? invoices : invoices.filter((inv) => inv.status === filter)),
    [filter, invoices]
  );

  if (!hydrated) {
    return <TableScreenSkeleton label="Loading invoices" />;
  }
  if (activeCompany === null) {
    return <OnboardingScreen redirectToHome={false} />;
  }

  return (
    <section aria-labelledby="invoices-heading" className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="invoices-heading" className="text-2xl font-semibold tracking-tight">
            Invoices &amp; Receipts
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {formatPluralCount(invoices.length, "invoice", "invoices")} in{" "}
            {activeCompany.name}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="activo-btn-primary">
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>New Invoice</span>
        </Button>
      </header>

      <InvoiceStatusFilterTabs
        filter={filter}
        onChange={(next) =>
          router.replace(next === "all" ? "/invoices" : `/invoices?status=${next}`, {
            scroll: false,
          })
        }
      />

      <InvoicesTable
        invoices={filteredInvoices}
        onPrint={setReceiptInvoice}
        onMarkPaid={(id) => {
          const res = markInvoicePaid(id);
          if (res.ok) {
            toast.success("Invoice marked as paid.");
          }
        }}
        onVoid={(id) => {
          const res = voidInvoice(id);
          if (res.ok) {
            toast.success("Invoice voided and stock restored.");
          }
        }}
      />

      {createOpen && (
        <CreateInvoiceDrawer
          open={createOpen}
          onOpenChange={setCreateOpen}
          items={items}
          clients={clients}
          currency={activeCompany.currency}
          defaultTaxRateBps={activeCompany.defaultTaxRateBps}
        />
      )}

      {receiptInvoice !== null && (
        <ReceiptDialog
          company={activeCompany}
          invoice={receiptInvoice}
          lines={invoiceLines.filter((l) => l.invoiceId === receiptInvoice.id)}
          onClose={() => setReceiptInvoice(null)}
        />
      )}
    </section>
  );
}

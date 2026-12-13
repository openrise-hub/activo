"use client";

import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { Mail, MapPin, Phone, X } from "lucide-react";
import type { ClientRecord, InvoiceRecord } from "@/lib/domain/billing";
import { formatMoneyCents } from "@/lib/domain/money";

interface ClientDetailDrawerProps {
  readonly client: ClientRecord;
  readonly invoices: readonly InvoiceRecord[];
  readonly currency: string;
  readonly onClose: () => void;
}

function ClientContactSection({ client }: { readonly client: ClientRecord }) {
  return (
    <div className="space-y-2 text-sm">
      {client.phone !== undefined && (
        <a
          href={`tel:${client.phone}`}
          className="flex items-center gap-2 text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
        >
          <Phone aria-hidden="true" className="h-4 w-4 text-[var(--text-secondary)]" />
          <span>{client.phone}</span>
        </a>
      )}
      {client.email !== undefined && (
        <a
          href={`mailto:${client.email}`}
          className="flex items-center gap-2 text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
        >
          <Mail aria-hidden="true" className="h-4 w-4 text-[var(--text-secondary)]" />
          <span>{client.email}</span>
        </a>
      )}
      {client.address !== undefined && (
        <p className="flex items-center gap-2 text-[var(--text-secondary)]">
          <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{client.address}</span>
        </p>
      )}
    </div>
  );
}

function ClientInvoiceHistory({ invoices }: { readonly invoices: readonly InvoiceRecord[] }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
        Invoice History
      </h3>
      {invoices.length === 0 ? (
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          No invoices linked to this client yet.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
          {invoices.map((inv) => (
            <li
              key={inv.id}
              className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
            >
              <div>
                <p className="font-mono font-semibold">{inv.invoiceNumber}</p>
                <p className="text-[var(--text-secondary)]">{inv.status}</p>
              </div>
              <span className="font-mono font-medium tabular-nums">
                {formatMoneyCents(inv.totalCents, inv.currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ClientDetailDrawer({
  client,
  invoices,
  currency,
  onClose,
}: ClientDetailDrawerProps) {
  const totalSpendCents = invoices
    .filter((inv) => inv.status !== "void")
    .reduce((sum, inv) => sum + inv.totalCents, 0);

  return (
    <Drawer
      open={true}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      side="right"
    >
      <DrawerBackdrop className="fixed inset-0 z-50 bg-black/45" />
      <DrawerContent className="fixed inset-y-0 right-0 z-50 flex w-[min(94vw,26rem)] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DrawerTitle className="text-lg font-semibold tracking-tight">
              {client.name}
            </DrawerTitle>
            <DrawerDescription className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
              {client.taxId ?? "Community client"}
            </DrawerDescription>
          </div>
          <DrawerClose
            aria-label="Close client details"
            className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </DrawerClose>
        </div>

        <div className="mt-5 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3">
              <p className="text-[0.6875rem] uppercase tracking-wide text-[var(--text-secondary)]">
                Total Spend
              </p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums">
                {formatMoneyCents(totalSpendCents, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-3">
              <p className="text-[0.6875rem] uppercase tracking-wide text-[var(--text-secondary)]">
                Invoices
              </p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums">
                {invoices.length}
              </p>
            </div>
          </div>

          <ClientContactSection client={client} />
          <ClientInvoiceHistory invoices={invoices} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

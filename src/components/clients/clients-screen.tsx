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
import { Input } from "@ui-sdk/react/input";
import { toast } from "@ui-sdk/react/toast";
import { Archive, ChevronRight, Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ClientDetailDrawer } from "@/components/clients/client-detail-drawer";
import { ClientDialog } from "@/components/clients/client-dialog";
import { OnboardingScreen } from "@/components/company/onboarding-screen";
import { ClientsScreenSkeleton } from "@/components/ui/screen-skeleton";
import type { ClientRecord, InvoiceRecord } from "@/lib/domain/billing";
import { formatMoneyCents } from "@/lib/domain/money";
import { formatPluralCount } from "@/lib/i18n/plural";
import { useBilling } from "@/lib/workspace/billing-store";
import { useWorkspace } from "@/lib/workspace/store";

function filterClients(
  clients: readonly ClientRecord[],
  search: string,
  showArchived: boolean
): readonly ClientRecord[] {
  const q = search.trim().toLowerCase();
  return clients.filter((c) => {
    if (c.archived !== showArchived) {
      return false;
    }
    if (q.length === 0) {
      return true;
    }
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone?.toLowerCase().includes(q) ?? false) ||
      (c.email?.toLowerCase().includes(q) ?? false)
    );
  });
}

function buildClientsUrl(q: string, archived: boolean): string {
  const params = new URLSearchParams();
  if (q.length > 0) {
    params.set("q", q);
  }
  if (archived) {
    params.set("archived", "1");
  }
  const qs = params.toString();
  return qs.length > 0 ? `/clients?${qs}` : "/clients";
}

function ClientRowActions({
  client,
  onEdit,
  onToggleArchive,
}: {
  readonly client: ClientRecord;
  readonly onEdit: () => void;
  readonly onToggleArchive: () => void;
}) {
  return (
    <div className="relative z-10 flex items-center gap-1.5">
      <Button
        aria-label={`Edit ${client.name}`}
        onClick={onEdit}
        className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] sm:h-8 sm:w-8"
      >
        <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
      </Button>
      {client.archived ? (
        <Button
          aria-label={`Restore ${client.name}`}
          onClick={onToggleArchive}
          className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] sm:h-8 sm:w-8"
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <AlertDialog>
          <AlertDialogTrigger
            aria-label={`Archive ${client.name}`}
            className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] sm:h-8 sm:w-8"
          >
            <Archive aria-hidden="true" className="h-3.5 w-3.5" />
          </AlertDialogTrigger>
          <AlertDialogBackdrop className="fixed inset-0 z-50 bg-black/45" />
          <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <AlertDialogTitle className="text-base font-semibold">
              Archive {client.name}?
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-2 text-sm text-[var(--text-secondary)]">
              Existing invoices remain intact and you can restore this client anytime.
            </AlertDialogDescription>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialogClose className="activo-btn-secondary">Cancel</AlertDialogClose>
              <AlertDialogClose
                value="confirm"
                data-agent-confirm={`Archive ${client.name}`}
                onClick={onToggleArchive}
                className="activo-btn-primary bg-[var(--status-danger)] text-white"
              >
                Confirm Archive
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

function ClientDirectoryRow({
  client,
  clientInvoices,
  currency,
  onInspect,
  onEdit,
  onToggleArchive,
}: {
  readonly client: ClientRecord;
  readonly clientInvoices: readonly InvoiceRecord[];
  readonly currency: string;
  readonly onInspect: () => void;
  readonly onEdit: () => void;
  readonly onToggleArchive: () => void;
}) {
  const spendCents = clientInvoices
    .filter((i) => i.status !== "void")
    .reduce((sum, i) => sum + i.totalCents, 0);
  const contactText = [client.phone, client.email].filter(Boolean).join(", ");

  return (
    <li className="activo-list-row activo-row-interactive relative flex min-h-[56px] items-center justify-between gap-3 px-4 py-3">
      <button
        type="button"
        onClick={onInspect}
        aria-label={`View details for ${client.name}`}
        className="activo-focusable min-w-0 flex-1 text-left after:absolute after:inset-0"
      >
        <p className="wrap-anywhere text-sm font-semibold text-[var(--text-primary)]">
          {client.name}
        </p>
        {contactText.length > 0 && (
          <p className="wrap-anywhere text-xs text-[var(--text-secondary)]">
            {contactText}
          </p>
        )}
      </button>
      <div className="hidden shrink-0 text-right sm:block">
        <p className="font-mono text-sm font-medium tabular-nums">
          {formatMoneyCents(spendCents, currency)}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          {formatPluralCount(clientInvoices.length, "invoice", "invoices")}
        </p>
      </div>
      <ClientRowActions
        client={client}
        onEdit={onEdit}
        onToggleArchive={onToggleArchive}
      />
    </li>
  );
}

function ClientsList({
  clients,
  invoices,
  currency,
  onInspect,
  onEdit,
  onToggleArchive,
}: {
  readonly clients: readonly ClientRecord[];
  readonly invoices: readonly InvoiceRecord[];
  readonly currency: string;
  readonly onInspect: (clientId: string) => void;
  readonly onEdit: (client: ClientRecord) => void;
  readonly onToggleArchive: (client: ClientRecord) => void;
}) {
  if (clients.length === 0) {
    return (
      <div className="activo-card p-8 text-center text-sm text-[var(--text-secondary)]">
        No clients found.
      </div>
    );
  }
  return (
    <ul className="activo-card divide-y divide-[var(--border-subtle)] overflow-hidden">
      {clients.map((client) => (
        <ClientDirectoryRow
          key={client.id}
          client={client}
          clientInvoices={invoices.filter((inv) => inv.clientId === client.id)}
          currency={currency}
          onInspect={() => onInspect(client.id)}
          onEdit={() => onEdit(client)}
          onToggleArchive={() => onToggleArchive(client)}
        />
      ))}
    </ul>
  );
}

function ClientsSearchBar({
  search,
  showArchived,
  onSearch,
  onToggleArchived,
}: {
  readonly search: string;
  readonly showArchived: boolean;
  readonly onSearch: (value: string) => void;
  readonly onToggleArchived: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-[14rem] flex-1">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
        />
        <Input
          aria-label="Search clients"
          autoComplete="off"
          value={search}
          onValueChange={onSearch}
          placeholder="Search by name, phone, or email…"
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-9 pr-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:text-sm"
        />
      </div>
      <Button onClick={onToggleArchived} className="activo-btn-secondary h-10 text-xs">
        <span>{showArchived ? "Show Active" : "Show Archived"}</span>
      </Button>
    </div>
  );
}

export function ClientsScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hydrated, activeCompany } = useWorkspace();
  const { clients, invoices, createClient, updateClient, setClientArchived } =
    useBilling();
  const search = searchParams.get("q") ?? "";
  const showArchived = searchParams.get("archived") === "1";
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterClients(clients, search, showArchived),
    [clients, search, showArchived]
  );
  const selectedClient =
    selectedClientId === null ? null : (clients.find((c) => c.id === selectedClientId) ?? null);
  if (!hydrated) {
    return <ClientsScreenSkeleton />;
  }
  if (activeCompany === null) {
    return <OnboardingScreen redirectToHome={false} />;
  }
  const activeCount = clients.filter((c) => !c.archived).length;
  return (
    <section aria-labelledby="clients-heading" className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="clients-heading" className="text-2xl font-semibold tracking-tight">Clients</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {formatPluralCount(activeCount, "active client", "active clients")}
          </p>
        </div>
        <Button onClick={() => { setEditingClient(null); setDialogOpen(true); }} className="activo-btn-primary">
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>Add Client</span>
        </Button>
      </header>
      <ClientsSearchBar
        search={search}
        showArchived={showArchived}
        onSearch={(q) => router.replace(buildClientsUrl(q, showArchived), { scroll: false })}
        onToggleArchived={() =>
          router.replace(buildClientsUrl(search, !showArchived), { scroll: false })
        }
      />
      <ClientsList
        clients={filtered}
        invoices={invoices}
        currency={activeCompany.currency}
        onInspect={setSelectedClientId}
        onEdit={(client) => { setEditingClient(client); setDialogOpen(true); }}
        onToggleArchive={(client) => {
          setClientArchived(client.id, !client.archived);
          toast.success(client.archived ? "Client restored." : "Client archived.");
        }}
      />
      {dialogOpen && (
        <ClientDialog
          key={editingClient?.id ?? "new"}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          initialClient={editingClient}
          onSave={(payload) => {
            const res = editingClient === null ? createClient(payload) : updateClient(editingClient.id, payload);
            if (!res.ok) {
              return res.error;
            }
            toast.success(editingClient === null ? "Client added." : "Client updated.");
            return null;
          }}
        />
      )}
      {selectedClient !== null && (
        <ClientDetailDrawer
          client={selectedClient}
          invoices={invoices.filter((inv) => inv.clientId === selectedClient.id)}
          currency={activeCompany.currency}
          onClose={() => setSelectedClientId(null)}
        />
      )}
    </section>
  );
}

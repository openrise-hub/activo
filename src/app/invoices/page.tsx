import { AppShell } from "@/components/shell/app-shell";

export default function InvoicesPage() {
  return (
    <AppShell>
      <section className="activo-card p-6">
        <h1 className="text-xl font-semibold tracking-tight">Invoices</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Issue invoices with automatic FIFO deduction and printable receipts.
        </p>
      </section>
    </AppShell>
  );
}

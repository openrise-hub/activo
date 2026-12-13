import { AppShell } from "@/components/shell/app-shell";

export default function StockPage() {
  return (
    <AppShell>
      <section className="activo-card p-6">
        <h1 className="text-xl font-semibold tracking-tight">Stock</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          FIFO stock lots, Stock In/Out adjustments, and movement ledger.
        </p>
      </section>
    </AppShell>
  );
}

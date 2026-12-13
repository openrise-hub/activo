import { AppShell } from "@/components/shell/app-shell";

export default function ItemsPage() {
  return (
    <AppShell>
      <section className="activo-card p-6">
        <h1 className="text-xl font-semibold tracking-tight">Items</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Product catalog, categories, low-stock alerts, and CSV import/export.
        </p>
      </section>
    </AppShell>
  );
}

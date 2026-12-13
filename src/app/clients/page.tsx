import { AppShell } from "@/components/shell/app-shell";

export default function ClientsPage() {
  return (
    <AppShell>
      <section className="activo-card p-6">
        <h1 className="text-xl font-semibold tracking-tight">Clients</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage local buyers, contact details, and invoice spend history.
        </p>
      </section>
    </AppShell>
  );
}

import { Button } from "@ui-sdk/react/button";
import { CheckCircle2, KeyRound, Layers, ShieldCheck, WifiOff } from "lucide-react";
import Link from "next/link";
import { getAppEnvStatus, type AppEnvStatus } from "@/lib/env";

const CORE_CAPABILITIES = [
  {
    id: "rls",
    icon: ShieldCheck,
    title: "Tenant Isolation",
    summary: "Every query and mutation verifies membership and workspace ownership.",
  },
  {
    id: "fifo",
    icon: Layers,
    title: "Atomic FIFO Lots",
    summary: "Integer-cent valuation with oldest-lot consumption and exact COGS.",
  },
  {
    id: "offline",
    icon: WifiOff,
    title: "Offline-Ready Ledger",
    summary: "Built to stay responsive on budget phones and intermittent networks.",
  },
] as const;

function EnvironmentStatusPanel({ envStatus }: { readonly envStatus: AppEnvStatus }) {
  if (envStatus.kind === "ready") {
    return (
      <section aria-labelledby="ready-heading" className="activo-card mt-10 p-5 sm:p-6">
        <div className="flex items-center gap-2.5 text-[var(--status-success)]">
          <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
          <h2 id="ready-heading" className="text-base font-semibold">
            Clerk &amp; Convex Configuration Active
          </h2>
        </div>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Sign in to access your community inventory workspace.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="setup-heading" className="activo-card mt-10 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <KeyRound
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]"
        />
        <div className="min-w-0 flex-1">
          <h2 id="setup-heading" className="text-base font-semibold tracking-tight">
            Finish Local Environment Setup
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Copy <code className="font-mono text-xs">.env.example</code> to{" "}
            <code className="font-mono text-xs">.env.local</code> and add the
            required Clerk and Convex variables below.
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {envStatus.missingKeys.map((key) => (
              <li
                key={key}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 font-mono text-xs"
              >
                {key}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function CapabilityGrid() {
  return (
    <section aria-label="Core capabilities" className="mt-8 grid gap-4 sm:grid-cols-3">
      {CORE_CAPABILITIES.map((item) => {
        const Icon = item.icon;
        return (
          <article key={item.id} className="activo-card p-5">
            <Icon
              aria-hidden="true"
              className="h-5 w-5 text-[var(--accent-primary)]"
            />
            <h2 className="mt-3 text-sm font-semibold">{item.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {item.summary}
            </p>
          </article>
        );
      })}
    </section>
  );
}

export default function HomePage() {
  const envStatus = getAppEnvStatus();

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col justify-center px-5 py-12 sm:px-8">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-primary)] font-mono text-sm font-bold text-[var(--accent-primary-ink)]"
          >
            AC
          </span>
          <div>
            <p className="text-base font-semibold tracking-tight" translate="no">
              Activo
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Community Inventory &amp; Invoicing
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[var(--accent-primary)]"
          />
          {envStatus.kind === "ready" ? "Connected" : "Local Setup"}
        </span>
      </header>

      <section className="mt-10">
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Lightweight inventory and invoicing for neighborhood shops and co-ops.
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
          Track FIFO stock layers, manage local clients, and issue clean
          printable receipts with multi-tenant security.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button render={<Link href="/sign-in" />} className="activo-btn-primary">
            <span>Sign In</span>
          </Button>
          <Button render={<Link href="/sign-up" />} className="activo-btn-secondary">
            <span>Create Account</span>
          </Button>
        </div>
      </section>

      <EnvironmentStatusPanel envStatus={envStatus} />
      <CapabilityGrid />
    </main>
  );
}

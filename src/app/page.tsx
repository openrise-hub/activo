"use client";

import { ArrowLeftRight, FileText, Package, Settings, Users } from "lucide-react";
import Link from "next/link";
import { OnboardingScreen } from "@/components/company/onboarding-screen";
import { AppShell } from "@/components/shell/app-shell";
import { usePreferences } from "@/lib/preferences/context";
import { useWorkspace } from "@/lib/workspace/store";

const SHORTCUTS = [
  { href: "/items", key: "items", icon: Package },
  { href: "/stock", key: "stock", icon: ArrowLeftRight },
  { href: "/invoices", key: "invoices", icon: FileText },
  { href: "/clients", key: "clients", icon: Users },
] as const;

function WorkspaceOverview() {
  const { messages } = usePreferences();
  const { hydrated, activeCompany, activeMembers } = useWorkspace();

  if (!hydrated) {
    return (
      <div className="activo-card p-6 text-sm text-[var(--text-secondary)]">
        Loading…
      </div>
    );
  }

  if (activeCompany === null) {
    return <OnboardingScreen redirectToHome={false} />;
  }

  return (
    <section aria-labelledby="workspace-overview-title" className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            {activeCompany.currency} · Tax {(activeCompany.defaultTaxRateBps / 100).toFixed(2)}%
          </p>
          <h1
            id="workspace-overview-title"
            className="mt-1 text-2xl font-semibold tracking-tight text-balance"
          >
            {activeCompany.name}
          </h1>
        </div>
        <Link href="/settings" className="activo-btn-secondary">
          <Settings aria-hidden="true" className="h-4 w-4" />
          <span>{messages.nav.settings}</span>
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <article className="activo-card p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
            {messages.onboarding.currencyLabel}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {activeCompany.currency}
          </p>
        </article>
        <article className="activo-card p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
            {messages.onboarding.thresholdLabel}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {activeCompany.defaultLowStockThreshold}
          </p>
        </article>
        <article className="activo-card p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
            {messages.settings.membersHeading}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {activeMembers.length}
          </p>
        </article>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SHORTCUTS.map((entry) => {
          const Icon = entry.icon;
          return (
            <Link
              key={entry.key}
              href={entry.href}
              className="activo-card activo-focusable flex items-center gap-3 p-4 transition-transform duration-150 ease-[var(--ease-out)] hover:-translate-y-0.5"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]"
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold">{messages.nav[entry.key]}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <AppShell>
      <WorkspaceOverview />
    </AppShell>
  );
}

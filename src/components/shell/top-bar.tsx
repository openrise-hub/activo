"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import {
  Building2,
  Check,
  ChevronDown,
  Languages,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Wifi,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useAppEnvStatus } from "@/components/providers/app-providers";
import { usePreferences } from "@/lib/preferences/context";
import { useWorkspace } from "@/lib/workspace/store";

function SyncStatusPill() {
  const { messages, networkState, pendingSyncCount } = usePreferences();
  const envStatus = useAppEnvStatus();

  if (networkState === "offline") {
    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-warning-bg)] px-2.5 py-1 text-xs font-medium text-[var(--status-warning)]"
      >
        <WifiOff aria-hidden="true" className="h-3.5 w-3.5" />
        <span>{messages.shell.offline}</span>
      </span>
    );
  }

  if (networkState === "syncing") {
    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-soft-ink)]"
      >
        <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
        <span className="tabular-nums">
          {messages.shell.syncing} ({pendingSyncCount})
        </span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={
        envStatus.kind === "ready"
          ? messages.shell.online
          : messages.shell.localMode
      }
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--status-success-bg)] px-2.5 text-xs font-medium text-[var(--status-success)] whitespace-nowrap"
    >
      <Wifi aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">
        {envStatus.kind === "ready"
          ? messages.shell.online
          : messages.shell.localMode}
      </span>
    </span>
  );
}

function WorkspaceSwitcher() {
  const { messages } = usePreferences();
  const { companies, activeCompany, selectCompany } = useWorkspace();

  if (companies.length === 0 || activeCompany === null) {
    return (
      <Link
        href="/onboarding"
        className="activo-focusable inline-flex h-9 max-w-[11rem] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium whitespace-nowrap sm:max-w-none sm:px-3 sm:text-sm"
      >
        <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
        <span className="truncate">{messages.shell.newWorkspace}</span>
      </Link>
    );
  }

  const selectItems = companies.map((company) => ({
    value: company.id,
    label: company.name,
  }));

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <Select
        items={selectItems}
        value={activeCompany.id}
        onValueChange={(nextValue) => {
          if (typeof nextValue === "string") {
            selectCompany(nextValue);
          }
        }}
      >
        <SelectTrigger
          aria-label={messages.shell.workspaceSwitcher}
          className="activo-focusable flex h-9 min-w-0 w-full max-w-[9.75rem] items-center gap-1.5 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs font-medium sm:max-w-[17rem] sm:gap-2 sm:px-2.5 sm:text-sm"
        >
          <Building2
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
          />
          <SelectValue className="min-w-0 flex-1 truncate text-left" />
          <ChevronDown
            aria-hidden="true"
            className="ms-auto h-4 w-4 shrink-0 text-[var(--text-secondary)]"
          />
        </SelectTrigger>
        <SelectContent className="z-50 min-w-[13rem] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-lg">
          {companies.map((company) => (
            <SelectItem
              key={company.id}
              value={company.id}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm data-highlighted:bg-[var(--bg-subtle)]"
            >
              <span className="truncate">{company.name}</span>
              <SelectItemIndicator>
                <Check aria-hidden="true" className="h-4 w-4 text-[var(--accent-primary)]" />
              </SelectItemIndicator>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        render={<Link href="/onboarding" />}
        aria-label={messages.shell.newWorkspace}
        className="activo-focusable hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] sm:inline-flex"
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function TopBar() {
  const { locale, messages, theme, toggleLocale, toggleTheme } = usePreferences();

  return (
    <header className="no-print sticky top-0 z-30 flex h-15 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 backdrop-blur-xs sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
        <Link
          href="/"
          className="activo-focusable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] font-mono text-xs font-bold text-[var(--accent-primary-ink)] md:hidden"
          aria-label="Activo"
        >
          AC
        </Link>
        <WorkspaceSwitcher />
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <SyncStatusPill />

        <Button
          onClick={toggleLocale}
          aria-label={messages.shell.switchLocale}
          className="activo-focusable inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] sm:h-9"
        >
          <Languages aria-hidden="true" className="h-3.5 w-3.5" />
          <span>{locale.toUpperCase()}</span>
        </Button>

        <Button
          onClick={toggleTheme}
          aria-label={messages.shell.toggleTheme}
          className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] sm:h-9 sm:w-9"
        >
          {theme === "dark" ? (
            <Sun aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Moon aria-hidden="true" className="h-4 w-4" />
          )}
        </Button>

        <Link
          href="/settings"
          aria-label={messages.nav.settings}
          className="activo-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] sm:h-9 sm:w-9 md:hidden"
        >
          <Settings aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </header>
  );
}

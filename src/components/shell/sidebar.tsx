"use client";

import { Button } from "@ui-sdk/react/button";
import { clsx } from "clsx";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePreferences } from "@/lib/preferences/context";
import { NAV_ITEMS } from "./nav-items";

export function DesktopSidebar() {
  const pathname = usePathname();
  const { messages, sidebarCollapsed, toggleSidebar } = usePreferences();

  return (
    <aside
      aria-label="Primary navigation"
      className={clsx(
        "no-print hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] md:flex",
        "transition-[width] duration-200 ease-[var(--ease-out)]",
        sidebarCollapsed ? "w-[4.5rem]" : "w-60"
      )}
    >
      <div className="flex h-15 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
        <Link
          href="/"
          className="activo-focusable flex min-w-0 items-center gap-2.5 rounded-lg py-1"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] font-mono text-xs font-bold text-[var(--accent-primary-ink)]"
          >
            AC
          </span>
          {!sidebarCollapsed && (
            <span
              className="truncate text-base font-semibold tracking-tight"
              translate="no"
            >
              Activo
            </span>
          )}
        </Link>
        {!sidebarCollapsed && (
          <Button
            aria-label={messages.shell.collapseSidebar}
            onClick={toggleSidebar}
            className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <PanelLeftClose aria-hidden="true" className="h-4 w-4" />
          </Button>
        )}
      </div>

      <nav className="flex-1 space-y-1 p-2.5" aria-label="Workspace sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const label = messages.nav[item.key];
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={sidebarCollapsed ? label : undefined}
              className={clsx(
                "activo-focusable flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                "transition-colors duration-150 ease-[var(--ease-out)]",
                sidebarCollapsed && "justify-center px-0",
                active
                  ? "bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              )}
            >
              <Icon aria-hidden="true" className="h-[1.125rem] w-[1.125rem] shrink-0" />
              {!sidebarCollapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>

      {sidebarCollapsed && (
        <div className="border-t border-[var(--border-subtle)] p-2.5">
          <Button
            aria-label={messages.shell.expandSidebar}
            onClick={toggleSidebar}
            className="activo-focusable flex h-10 w-full items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <PanelLeftOpen aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>
      )}
    </aside>
  );
}

"use client";

import type { ReactNode } from "react";
import { usePreferences } from "@/lib/preferences/context";
import { MobileBottomNav } from "./mobile-nav";
import { DesktopSidebar } from "./sidebar";
import { TopBar } from "./top-bar";

interface AppShellProps {
  readonly children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { messages } = usePreferences();

  return (
    <div className="flex min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--accent-primary-ink)]"
      >
        {messages.skipToContent}
      </a>

      <DesktopSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 md:pb-10 md:pt-7"
        >
          {children}
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}

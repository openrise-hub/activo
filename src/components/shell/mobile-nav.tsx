"use client";

import { clsx } from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePreferences } from "@/lib/preferences/context";
import { NAV_ITEMS } from "./nav-items";

const MOBILE_ITEMS = NAV_ITEMS.filter((item) => item.showInMobileBar);

export function MobileBottomNav() {
  const pathname = usePathname();
  const { messages } = usePreferences();

  return (
    <nav
      aria-label="Mobile navigation"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs md:hidden"
    >
      <ul className="grid grid-cols-5">
        {MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const label = messages.nav[item.key];
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "activo-focusable flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[0.6875rem] font-medium",
                  active
                    ? "text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)]"
                )}
              >
                <Icon aria-hidden="true" className="h-5 w-5" />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

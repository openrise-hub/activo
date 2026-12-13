"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { MESSAGES, type AppMessages, type Locale } from "@/lib/i18n/messages";

export type ThemeMode = "light" | "dark";
export type NetworkState = "online" | "offline" | "syncing";

interface PreferencesContextValue {
  readonly theme: ThemeMode;
  readonly locale: Locale;
  readonly messages: AppMessages;
  readonly sidebarCollapsed: boolean;
  readonly networkState: NetworkState;
  readonly pendingSyncCount: number;
  readonly toggleTheme: () => void;
  readonly toggleLocale: () => void;
  readonly toggleSidebar: () => void;
  readonly setPendingSyncCount: (count: number) => void;
}

const STORAGE_KEYS = {
  theme: "activo.theme",
  locale: "activo.locale",
  sidebar: "activo.sidebarCollapsed",
} as const;

const PreferencesContext = createContext<PreferencesContextValue | null>(null);
const prefListeners = new Set<() => void>();

function emitPrefChange(): void {
  for (const listener of prefListeners) {
    listener();
  }
}

function subscribePreferences(listener: () => void): () => void {
  prefListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === STORAGE_KEYS.theme ||
      event.key === STORAGE_KEYS.locale ||
      event.key === STORAGE_KEYS.sidebar
    ) {
      emitPrefChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    prefListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function subscribeOnline(listener: () => void): () => void {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

function getClientTheme(): ThemeMode {
  const stored = window.localStorage.getItem(STORAGE_KEYS.theme);
  return stored === "dark" || stored === "light" ? stored : "light";
}

function getClientLocale(): Locale {
  const stored = window.localStorage.getItem(STORAGE_KEYS.locale);
  return stored === "es" || stored === "en" ? stored : "en";
}

function getClientSidebar(): boolean {
  return window.localStorage.getItem(STORAGE_KEYS.sidebar) === "1";
}

function getClientOnline(): boolean {
  return navigator.onLine;
}

export function PreferencesProvider({ children }: { readonly children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribePreferences,
    getClientTheme,
    (): ThemeMode => "light"
  );
  const locale = useSyncExternalStore(
    subscribePreferences,
    getClientLocale,
    (): Locale => "en"
  );
  const sidebarCollapsed = useSyncExternalStore(
    subscribePreferences,
    getClientSidebar,
    () => false
  );
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getClientOnline,
    () => true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = getClientTheme() === "dark" ? "light" : "dark";
    window.localStorage.setItem(STORAGE_KEYS.theme, next);
    emitPrefChange();
  }, []);

  const toggleLocale = useCallback(() => {
    const next: Locale = getClientLocale() === "en" ? "es" : "en";
    window.localStorage.setItem(STORAGE_KEYS.locale, next);
    emitPrefChange();
  }, []);

  const toggleSidebar = useCallback(() => {
    const next = !getClientSidebar();
    window.localStorage.setItem(STORAGE_KEYS.sidebar, next ? "1" : "0");
    emitPrefChange();
  }, []);

  const networkState: NetworkState = useMemo(() => {
    if (!isOnline) {
      return "offline";
    }
    if (pendingSyncCount > 0) {
      return "syncing";
    }
    return "online";
  }, [isOnline, pendingSyncCount]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme,
      locale,
      messages: MESSAGES[locale],
      sidebarCollapsed,
      networkState,
      pendingSyncCount,
      toggleTheme,
      toggleLocale,
      toggleSidebar,
      setPendingSyncCount,
    }),
    [
      theme,
      locale,
      sidebarCollapsed,
      networkState,
      pendingSyncCount,
      toggleTheme,
      toggleLocale,
      toggleSidebar,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (ctx === null) {
    throw new Error("usePreferences must be used inside PreferencesProvider.");
  }
  return ctx;
}

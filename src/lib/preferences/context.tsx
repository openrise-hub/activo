"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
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

function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }
  const stored = window.localStorage.getItem(STORAGE_KEYS.theme);
  if (stored === "dark" || stored === "light") {
    return stored;
  }
  return "light";
}

function readStoredLocale(): Locale {
  if (typeof window === "undefined") {
    return "en";
  }
  const stored = window.localStorage.getItem(STORAGE_KEYS.locale);
  if (stored === "es" || stored === "en") {
    return stored;
  }
  return "en";
}

function readStoredSidebar(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.localStorage.getItem(STORAGE_KEYS.sidebar) === "1";
}

export function PreferencesProvider({ children }: { readonly children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(readStoredTheme);
  const [locale, setLocale] = useState<Locale>(readStoredLocale);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readStoredSidebar);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem(STORAGE_KEYS.locale, locale);
  }, [locale]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.sidebar, sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale((prev) => (prev === "en" ? "es" : "en"));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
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

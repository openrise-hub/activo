"use client";

import { useEffect } from "react";
import {
  createIndexedDbOfflineStore,
  flushOfflineOutbox,
} from "@/lib/domain/offline-queue";
import { usePreferences } from "@/lib/preferences/context";

export function PwaRegistrar() {
  const { setPendingSyncCount } = usePreferences();

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const store = createIndexedDbOfflineStore();
    async function syncPending(): Promise<void> {
      try {
        const pending = await store.listMutations();
        setPendingSyncCount(pending.length);
        if (pending.length > 0 && navigator.onLine) {
          const summary = await flushOfflineOutbox(store, () => Promise.resolve(true));
          setPendingSyncCount(summary.remaining);
        }
      } catch {
        setPendingSyncCount(0);
      }
    }

    void syncPending();
    const handleOnline = () => {
      void syncPending();
    };
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, [setPendingSyncCount]);

  return null;
}

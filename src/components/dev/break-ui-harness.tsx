"use client";

import { Button } from "@ui-sdk/react/button";
import { useState } from "react";
import {
  buildStressFixture,
  type StressPreset,
} from "@/components/dev/break-ui-fixtures";
import { BILLING_STORAGE_KEY } from "@/lib/workspace/billing-reducer";
import { INVENTORY_STORAGE_KEY } from "@/lib/workspace/inventory-reducer";
import { WORKSPACE_STORAGE_KEY } from "@/lib/workspace/reducer";

const PRESETS: readonly { readonly id: StressPreset; readonly label: string }[] = [
  { id: "demo", label: "Demo" },
  { id: "worst", label: "Worst-case" },
  { id: "empty", label: "Empty" },
  { id: "one", label: "One" },
  { id: "thousand", label: "1,000 rows" },
];

function applyStressPreset(preset: StressPreset): void {
  const bundle = buildStressFixture(preset);
  window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(bundle.workspaces));
  window.localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(bundle.inventory));
  window.localStorage.setItem(BILLING_STORAGE_KEY, JSON.stringify(bundle.billing));
  window.location.reload();
}

export function BreakUiHarness() {
  const [open, setOpen] = useState(false);

  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  return (
    <aside
      aria-label="UI stress fixtures"
      className="no-print fixed bottom-18 right-3 z-40 md:bottom-4 md:right-4"
    >
      {open ? (
        <div className="activo-card flex flex-wrap items-center gap-1.5 p-2 shadow-lg">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              onClick={() => applyStressPreset(preset.id)}
              className="activo-btn-secondary h-8 px-2.5 text-xs"
            >
              <span>{preset.label}</span>
            </Button>
          ))}
          <Button
            onClick={() => setOpen(false)}
            className="activo-btn-secondary h-8 px-2 text-xs"
            aria-label="Close stress harness"
          >
            <span>Hide</span>
          </Button>
        </div>
      ) : (
        <Button
          onClick={() => setOpen(true)}
          className="activo-btn-secondary h-8 px-2.5 font-mono text-xs shadow-sm"
        >
          <span>Fixtures</span>
        </Button>
      )}
    </aside>
  );
}

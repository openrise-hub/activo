"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { OverlayHost } from "@ui-sdk/react/overlays";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { BreakUiHarness } from "@/components/dev/break-ui-harness";
import { getAppEnvStatus, type AppEnvStatus } from "@/lib/env";
import { PreferencesProvider } from "@/lib/preferences/context";
import { BillingProvider } from "@/lib/workspace/billing-store";
import { InventoryProvider } from "@/lib/workspace/inventory-store";
import { WorkspaceProvider } from "@/lib/workspace/store";
import { PwaRegistrar } from "./pwa-registrar";

const EnvStatusContext = createContext<AppEnvStatus>({
  kind: "missing",
  missingKeys: [],
});

export function useAppEnvStatus(): AppEnvStatus {
  return useContext(EnvStatusContext);
}

interface AppProvidersProps {
  readonly children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const envStatus = useMemo(() => getAppEnvStatus(), []);
  const convexClient = useMemo(
    () =>
      envStatus.kind === "ready"
        ? new ConvexReactClient(envStatus.convexUrl)
        : null,
    [envStatus]
  );

  const innerTree = (
    <PreferencesProvider>
      <WorkspaceProvider>
        <InventoryProvider>
          <BillingProvider>
            <PwaRegistrar />
            <OverlayHost />
            <BreakUiHarness />
            {children}
          </BillingProvider>
        </InventoryProvider>
      </WorkspaceProvider>
    </PreferencesProvider>
  );

  if (envStatus.kind === "missing" || convexClient === null) {
    return (
      <EnvStatusContext.Provider value={envStatus}>
        {innerTree}
      </EnvStatusContext.Provider>
    );
  }

  return (
    <EnvStatusContext.Provider value={envStatus}>
      <ClerkProvider publishableKey={envStatus.clerkPublishableKey}>
        <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
          {innerTree}
        </ConvexProviderWithClerk>
      </ClerkProvider>
    </EnvStatusContext.Provider>
  );
}

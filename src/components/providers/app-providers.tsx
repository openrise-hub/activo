"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { OverlayHost } from "@ui-sdk/react/overlays";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { getAppEnvStatus, type AppEnvStatus } from "@/lib/env";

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

  if (envStatus.kind === "missing" || convexClient === null) {
    return (
      <EnvStatusContext.Provider value={envStatus}>
        <OverlayHost />
        {children}
      </EnvStatusContext.Provider>
    );
  }

  return (
    <EnvStatusContext.Provider value={envStatus}>
      <ClerkProvider publishableKey={envStatus.clerkPublishableKey}>
        <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
          <OverlayHost />
          {children}
        </ConvexProviderWithClerk>
      </ClerkProvider>
    </EnvStatusContext.Provider>
  );
}

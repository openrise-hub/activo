import { describe, expect, it } from "vitest";
import { getAppEnvStatus, isPlaceholderValue } from "../env";

describe("application environment configuration", () => {
  it("flags empty and template placeholder values as unconfigured", () => {
    expect(isPlaceholderValue(undefined)).toBe(true);
    expect(isPlaceholderValue("")).toBe(true);
    expect(isPlaceholderValue("   ")).toBe(true);
    expect(isPlaceholderValue("pk_test_replace_me")).toBe(true);
    expect(isPlaceholderValue("https://your-deployment.convex.cloud")).toBe(true);
    expect(isPlaceholderValue("pk_test_YWN0aXZvLmV4YW1wbGUuY29tJA")).toBe(false);
    expect(isPlaceholderValue("https://calm-fox-123.convex.cloud")).toBe(false);
  });

  it("reports missing keys when Clerk or Convex public env vars are absent", () => {
    const missing = getAppEnvStatus({});
    expect(missing).toEqual({
      kind: "missing",
      missingKeys: [
        "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
        "NEXT_PUBLIC_CONVEX_URL",
      ],
    });
  });

  it("returns ready status when valid public keys are provided", () => {
    const ready = getAppEnvStatus({
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_livevalue123",
      NEXT_PUBLIC_CONVEX_URL: "https://calm-fox-123.convex.cloud",
    });
    expect(ready).toEqual({
      kind: "ready",
      clerkPublishableKey: "pk_test_livevalue123",
      convexUrl: "https://calm-fox-123.convex.cloud",
    });
  });
});

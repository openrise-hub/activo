export type AppEnvStatus =
  | {
      readonly kind: "ready";
      readonly clerkPublishableKey: string;
      readonly convexUrl: string;
    }
  | {
      readonly kind: "missing";
      readonly missingKeys: readonly string[];
    };

export interface EnvSource {
  readonly NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?: string | undefined;
  readonly NEXT_PUBLIC_CONVEX_URL?: string | undefined;
}

const PLACEHOLDER_TOKENS = [
  "replace_me",
  "your-deployment",
  "your-instance",
  "your_key",
  "placeholder",
];

export function isPlaceholderValue(value: string | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return true;
  }
  const lowered = trimmed.toLowerCase();
  return PLACEHOLDER_TOKENS.some((token) => lowered.includes(token));
}

export function getAppEnvStatus(
  source: EnvSource = {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    NEXT_PUBLIC_CONVEX_URL: process.env.NEXT_PUBLIC_CONVEX_URL,
  }
): AppEnvStatus {
  const missingKeys: string[] = [];
  const clerkKey = source.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
  const convexUrl = source.NEXT_PUBLIC_CONVEX_URL?.trim();

  if (isPlaceholderValue(clerkKey)) {
    missingKeys.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
  }
  if (isPlaceholderValue(convexUrl)) {
    missingKeys.push("NEXT_PUBLIC_CONVEX_URL");
  }
  if (missingKeys.length > 0 || clerkKey === undefined || convexUrl === undefined) {
    return { kind: "missing", missingKeys };
  }
  return {
    kind: "ready",
    clerkPublishableKey: clerkKey,
    convexUrl,
  };
}

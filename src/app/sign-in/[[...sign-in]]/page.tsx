import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { getAppEnvStatus } from "@/lib/env";

export default function SignInPage() {
  const env = getAppEnvStatus();

  if (env.kind === "missing") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6 py-12">
        <div className="activo-card p-6">
          <h1 className="text-xl font-semibold tracking-tight">
            Authentication Setup Required
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Add your Clerk keys to{" "}
            <code className="font-mono text-xs">.env.local</code> to enable
            sign-in.
          </p>
          <ul className="mt-4 space-y-1.5 font-mono text-xs text-[var(--text-primary)]">
            {env.missingKeys.map((key) => (
              <li
                key={key}
                className="rounded-md bg-[var(--bg-subtle)] px-2.5 py-1.5"
              >
                {key}
              </li>
            ))}
          </ul>
          <Link href="/" className="activo-btn-secondary mt-6 inline-flex">
            Back to Setup Guide
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
    </main>
  );
}

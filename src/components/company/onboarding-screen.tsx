"use client";

import { toast } from "@ui-sdk/react/toast";
import { Building2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { CompanyForm } from "@/components/company/company-form";
import { usePreferences } from "@/lib/preferences/context";
import { useWorkspace } from "@/lib/workspace/store";

interface OnboardingScreenProps {
  readonly redirectToHome?: boolean | undefined;
}

export function OnboardingScreen({ redirectToHome = true }: OnboardingScreenProps) {
  const router = useRouter();
  const { messages } = usePreferences();
  const { createCompany } = useWorkspace();

  return (
    <section
      aria-labelledby="onboarding-title"
      className="mx-auto max-w-2xl py-2 sm:py-4"
    >
      <div className="mb-6 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]"
        >
          <Building2 className="h-5 w-5" />
        </span>
        <div>
          <h1
            id="onboarding-title"
            className="text-2xl font-semibold tracking-tight text-balance"
          >
            {messages.onboarding.title}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            {messages.onboarding.subtitle}
          </p>
        </div>
      </div>

      <div className="activo-card p-5 sm:p-6">
        <CompanyForm
          submitLabel={messages.onboarding.submitLabel}
          onSubmitValid={(payload) => {
            createCompany(payload);
            toast.success(messages.onboarding.createdToast);
            if (redirectToHome) {
              router.push("/");
            }
          }}
        />
      </div>
    </section>
  );
}

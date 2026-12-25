"use client";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { toast } from "@ui-sdk/react/toast";
import { useRouter, useSearchParams } from "next/navigation";
import { CompanyForm } from "@/components/company/company-form";
import { OnboardingScreen } from "@/components/company/onboarding-screen";
import { TeamMembersPanel } from "@/components/company/team-members-panel";
import { SettingsScreenSkeleton } from "@/components/ui/screen-skeleton";
import { usePreferences } from "@/lib/preferences/context";
import { useWorkspace } from "@/lib/workspace/store";

export function SettingsScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { messages } = usePreferences();
  const { hydrated, activeCompany, activeMembers, updateCompany } = useWorkspace();
  const tab = searchParams.get("tab") === "team" ? "team" : "general";

  if (!hydrated) {
    return <SettingsScreenSkeleton />;
  }

  if (activeCompany === null) {
    return <OnboardingScreen redirectToHome={false} />;
  }

  return (
    <section aria-labelledby="settings-heading" className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1
          id="settings-heading"
          className="text-2xl font-semibold tracking-tight text-balance"
        >
          {messages.settings.title}
        </h1>
      </header>

      <Tabs
        value={tab}
        onValueChange={(next) => {
          if (next === "general" || next === "team") {
            router.replace(next === "general" ? "/settings" : "/settings?tab=team", {
              scroll: false,
            });
          }
        }}
        className="space-y-5"
      >
        <TabsList
          aria-label={messages.settings.title}
          className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
        >
          <TabsTab
            value="general"
            className="activo-focusable min-h-9 rounded-lg px-4 py-2 text-sm font-medium text-[var(--text-secondary)] data-selected:bg-[var(--bg-surface)] data-selected:text-[var(--text-primary)] data-selected:shadow-xs"
          >
            {messages.settings.generalTab}
          </TabsTab>
          <TabsTab
            value="team"
            className="activo-focusable min-h-9 rounded-lg px-4 py-2 text-sm font-medium text-[var(--text-secondary)] data-selected:bg-[var(--bg-surface)] data-selected:text-[var(--text-primary)] data-selected:shadow-xs"
          >
            {messages.settings.teamTab}
          </TabsTab>
        </TabsList>

        <TabsPanel value="general" className="activo-card p-5 sm:p-6">
          <CompanyForm
            key={activeCompany.id}
            initialCompany={activeCompany}
            submitLabel={messages.settings.saveButton}
            onSubmitValid={(payload) => {
              const result = updateCompany(activeCompany.id, payload);
              if (result.ok) {
                toast.success(messages.settings.savedToast);
              }
            }}
          />
        </TabsPanel>

        <TabsPanel value="team" className="activo-card p-5 sm:p-6">
          <h2 className="mb-4 text-base font-semibold">
            {messages.settings.membersHeading}
          </h2>
          <TeamMembersPanel companyId={activeCompany.id} members={activeMembers} />
        </TabsPanel>
      </Tabs>
    </section>
  );
}

"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Check, ChevronDown, Trash2, UserPlus } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import type { MemberRole } from "../../../convex/lib/rls";
import { usePreferences } from "@/lib/preferences/context";
import { useWorkspace } from "@/lib/workspace/store";
import type { CompanyMemberItem } from "@/lib/workspace/types";

interface TeamMembersPanelProps {
  readonly companyId: string;
  readonly members: readonly CompanyMemberItem[];
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:text-sm";

function RoleSelect({
  ariaLabel,
  value,
  onChange,
}: {
  readonly ariaLabel: string;
  readonly value: MemberRole;
  readonly onChange: (role: MemberRole) => void;
}) {
  const { messages } = usePreferences();
  const options: readonly { readonly value: MemberRole; readonly label: string }[] = [
    { value: "owner", label: messages.settings.roleOwner },
    { value: "manager", label: messages.settings.roleManager },
    { value: "member", label: messages.settings.roleMember },
  ];

  return (
    <Select
      items={[...options]}
      value={value}
      onValueChange={(nextValue) => {
        if (
          nextValue === "owner" ||
          nextValue === "manager" ||
          nextValue === "member"
        ) {
          onChange(nextValue);
        }
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className="activo-focusable flex h-9 min-w-[8rem] items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm"
      >
        <SelectValue />
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 text-[var(--text-secondary)]"
        />
      </SelectTrigger>
      <SelectContent className="z-50 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-lg">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm data-highlighted:bg-[var(--bg-subtle)]"
          >
            <span>{option.label}</span>
            <SelectItemIndicator>
              <Check
                aria-hidden="true"
                className="h-4 w-4 text-[var(--accent-primary)]"
              />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function MemberRow({
  companyId,
  member,
  onFeedback,
}: {
  readonly companyId: string;
  readonly member: CompanyMemberItem;
  readonly onFeedback: (message: string | null) => void;
}) {
  const { messages } = usePreferences();
  const { removeMember, updateMemberRole } = useWorkspace();

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{member.name}</p>
        <p className="truncate text-xs text-[var(--text-secondary)]">
          {member.email}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <RoleSelect
          ariaLabel={`Role for ${member.name}`}
          value={member.role}
          onChange={(nextRole) => {
            const res = updateMemberRole(companyId, member.id, nextRole);
            onFeedback(res.ok ? null : res.error);
          }}
        />
        <AlertDialog
          onOpenChange={(open) => {
            if (open) {
              onFeedback(null);
            }
          }}
        >
          <AlertDialogTrigger
            aria-label={`Remove ${member.name}`}
            className="activo-focusable inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
          </AlertDialogTrigger>
          <AlertDialogBackdrop className="fixed inset-0 z-50 bg-black/45" />
          <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <AlertDialogTitle className="text-base font-semibold">
              {messages.settings.removeConfirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-2 text-sm text-[var(--text-secondary)]">
              {messages.settings.removeConfirmBody}
            </AlertDialogDescription>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialogClose className="activo-btn-secondary">
                {messages.settings.cancel}
              </AlertDialogClose>
              <AlertDialogClose
                value="confirm"
                data-agent-confirm={`Remove ${member.name} from this workspace`}
                onClick={() => {
                  const res = removeMember(companyId, member.id);
                  onFeedback(res.ok ? null : res.error);
                }}
                className="activo-btn-primary bg-[var(--status-danger)] text-white"
              >
                {messages.settings.confirmRemove}
              </AlertDialogClose>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}

export function TeamMembersPanel({ companyId, members }: TeamMembersPanelProps) {
  const { messages } = usePreferences();
  const { addMember } = useWorkspace();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("member");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleAddMember(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = addMember({ companyId, name, email, role });
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    setErrorMessage(null);
    setName("");
    setEmail("");
    setRole("member");
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddMember}
        className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
      >
        <Field name="memberName">
          <FieldLabel className="mb-1.5 block text-xs font-medium">
            {messages.settings.memberNameLabel}
          </FieldLabel>
          <Input
            value={name}
            onValueChange={setName}
            placeholder="e.g. Rosa Mendoza…"
            className={INPUT_CLASS}
          />
          <FieldError />
        </Field>

        <Field name="memberEmail">
          <FieldLabel className="mb-1.5 block text-xs font-medium">
            {messages.settings.memberEmailLabel}
          </FieldLabel>
          <Input
            type="email"
            spellCheck={false}
            value={email}
            onValueChange={setEmail}
            placeholder="rosa@coop.example…"
            className={INPUT_CLASS}
          />
          <FieldError />
        </Field>

        <div>
          <span className="mb-1.5 block text-xs font-medium">
            {messages.settings.memberRoleLabel}
          </span>
          <RoleSelect
            ariaLabel={messages.settings.memberRoleLabel}
            value={role}
            onChange={setRole}
          />
        </div>

        <Button type="submit" className="activo-btn-primary h-10">
          <UserPlus aria-hidden="true" className="h-4 w-4" />
          <span>{messages.settings.addMemberButton}</span>
        </Button>
      </form>

      {errorMessage !== null && (
        <p
          role="alert"
          className="rounded-lg bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger)]"
        >
          {errorMessage}
        </p>
      )}

      <ul className="divide-y divide-[var(--border-subtle)]">
        {members.map((member) => (
          <MemberRow
            key={member.id}
            companyId={companyId}
            member={member}
            onFeedback={setErrorMessage}
          />
        ))}
      </ul>
    </div>
  );
}

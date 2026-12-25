"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { X } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import {
  validateClientInput,
  type ClientFieldErrors,
  type ClientRecord,
  type ValidatedClientPayload,
} from "@/lib/domain/billing";

interface ClientDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initialClient: ClientRecord | null;
  readonly onSave: (payload: ValidatedClientPayload) => string | null;
}

interface ClientDraft {
  readonly name: string;
  readonly phone: string;
  readonly email: string;
  readonly taxId: string;
  readonly address: string;
  readonly notes: string;
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:text-sm";

function buildDraft(client: ClientRecord | null): ClientDraft {
  if (client === null) {
    return { name: "", phone: "", email: "", taxId: "", address: "", notes: "" };
  }
  return {
    name: client.name,
    phone: client.phone ?? "",
    email: client.email ?? "",
    taxId: client.taxId ?? "",
    address: client.address ?? "",
    notes: client.notes ?? "",
  };
}

function ClientFields({
  draft,
  errors,
  onChange,
}: {
  readonly draft: ClientDraft;
  readonly errors: ClientFieldErrors;
  readonly onChange: (key: keyof ClientDraft, value: string) => void;
}) {
  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      <Field
        name="clientName"
        {...(errors.name !== undefined ? { invalid: true } : {})}
        className="sm:col-span-2"
      >
        <FieldLabel className="mb-1 block text-xs font-medium">Client Name</FieldLabel>
        <Input
          value={draft.name}
          onValueChange={(v) => onChange("name", v)}
          placeholder="e.g. Comedor Comunitario Sur…"
          required
          className={INPUT_CLASS}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => errors.name ?? ""}
        </FieldError>
      </Field>

      <Field name="clientPhone">
        <FieldLabel className="mb-1 block text-xs font-medium">Phone (optional)</FieldLabel>
        <Input
          type="tel"
          inputMode="tel"
          value={draft.phone}
          onValueChange={(v) => onChange("phone", v)}
          placeholder="+1 555 0100…"
          className={INPUT_CLASS}
        />
      </Field>

      <Field
        name="clientEmail"
        {...(errors.email !== undefined ? { invalid: true } : {})}
      >
        <FieldLabel className="mb-1 block text-xs font-medium">Email (optional)</FieldLabel>
        <Input
          type="email"
          spellCheck={false}
          value={draft.email}
          onValueChange={(v) => onChange("email", v)}
          placeholder="buyer@coop.example…"
          className={INPUT_CLASS}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => errors.email ?? ""}
        </FieldError>
      </Field>

      <Field name="clientTaxId">
        <FieldLabel className="mb-1 block text-xs font-medium">Tax ID (optional)</FieldLabel>
        <Input
          value={draft.taxId}
          onValueChange={(v) => onChange("taxId", v)}
          autoComplete="off"
          spellCheck={false}
          placeholder="V-12345678…"
          className={`${INPUT_CLASS} font-mono`}
        />
      </Field>

      <Field name="clientAddress">
        <FieldLabel className="mb-1 block text-xs font-medium">Address (optional)</FieldLabel>
        <Input
          value={draft.address}
          onValueChange={(v) => onChange("address", v)}
          placeholder="Neighborhood or street…"
          className={INPUT_CLASS}
        />
      </Field>

      <Field name="clientNotes" className="sm:col-span-2">
        <FieldLabel className="mb-1 block text-xs font-medium">Notes (optional)</FieldLabel>
        <Input
          value={draft.notes}
          onValueChange={(v) => onChange("notes", v)}
          autoComplete="off"
          placeholder="Delivery or credit preferences…"
          className={INPUT_CLASS}
        />
      </Field>
    </div>
  );
}

export function ClientDialog({
  open,
  onOpenChange,
  initialClient,
  onSave,
}: ClientDialogProps) {
  const [draft, setDraft] = useState<ClientDraft>(() => buildDraft(initialClient));
  const [errors, setErrors] = useState<ClientFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  function handleChange(key: keyof ClientDraft, value: string): void {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSubmitError(null);
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const checked = validateClientInput(draft);
    if (!checked.ok) {
      setErrors(checked.fieldErrors);
      return;
    }
    const err = onSave(checked.value);
    if (err !== null) {
      setSubmitError(err);
      return;
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="fixed inset-0 z-50 bg-black/45" />
      <DialogContent className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(94vw,32rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <DialogTitle className="text-lg font-semibold tracking-tight">
            {initialClient === null ? "Add Client" : "Edit Client"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {initialClient === null ? "Add a client record" : "Edit client record"}
          </DialogDescription>
          <DialogClose
            aria-label="Close client dialog"
            className="activo-focusable inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
          <ClientFields draft={draft} errors={errors} onChange={handleChange} />
          {submitError !== null && (
            <p
              role="alert"
              className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--status-danger)]"
            >
              {submitError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <DialogClose className="activo-btn-secondary">Cancel</DialogClose>
            <Button type="submit" className="activo-btn-primary">
              <span>{initialClient === null ? "Create Client" : "Save Client"}</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

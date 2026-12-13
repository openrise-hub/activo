"use client";

import { Button } from "@ui-sdk/react/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Check, ChevronDown } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import {
  SUPPORTED_CURRENCIES,
  validateCompanyInput,
  type CompanyFieldErrors,
  type ValidatedCompanyPayload,
} from "@/lib/domain/company";
import { usePreferences } from "@/lib/preferences/context";
import type { CompanyRecord } from "@/lib/workspace/types";

interface CompanyFormProps {
  readonly initialCompany?: CompanyRecord | undefined;
  readonly submitLabel: string;
  readonly onSubmitValid: (payload: ValidatedCompanyPayload) => void;
}

interface CompanyFormDraft {
  readonly name: string;
  readonly currency: string;
  readonly defaultTaxRatePercent: string;
  readonly defaultLowStockThreshold: string;
  readonly taxId: string;
  readonly address: string;
  readonly phone: string;
}

const DEFAULT_DRAFT: CompanyFormDraft = {
  name: "",
  currency: "USD",
  defaultTaxRatePercent: "0",
  defaultLowStockThreshold: "5",
  taxId: "",
  address: "",
  phone: "",
};

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]";

function buildInitialDraft(company?: CompanyRecord): CompanyFormDraft {
  if (company === undefined) {
    return DEFAULT_DRAFT;
  }
  return {
    name: company.name,
    currency: company.currency,
    defaultTaxRatePercent: String(company.defaultTaxRateBps / 100),
    defaultLowStockThreshold: String(company.defaultLowStockThreshold),
    taxId: company.taxId ?? "",
    address: company.address ?? "",
    phone: company.phone ?? "",
  };
}

function CurrencySelectField({
  value,
  error,
  onChange,
}: {
  readonly value: string;
  readonly error: string | undefined;
  readonly onChange: (value: string) => void;
}) {
  const { messages } = usePreferences();
  const currencyItems = SUPPORTED_CURRENCIES.map((entry) => ({
    value: entry.code,
    label: entry.label,
  }));

  return (
    <Field name="currency" {...(error !== undefined ? { invalid: true } : {})}>
      <FieldLabel className="mb-1.5 block text-sm font-medium">
        {messages.onboarding.currencyLabel}
      </FieldLabel>
      <Select
        items={currencyItems}
        value={value}
        onValueChange={(nextValue) => {
          if (typeof nextValue === "string") {
            onChange(nextValue);
          }
        }}
      >
        <SelectTrigger className="activo-focusable flex h-10 w-full items-center justify-between rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm">
          <SelectValue />
          <ChevronDown
            aria-hidden="true"
            className="h-4 w-4 text-[var(--text-secondary)]"
          />
        </SelectTrigger>
        <SelectContent className="z-50 max-h-60 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-lg">
          {SUPPORTED_CURRENCIES.map((entry) => (
            <SelectItem
              key={entry.code}
              value={entry.code}
              className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-sm data-highlighted:bg-[var(--bg-subtle)]"
            >
              <span>{entry.label}</span>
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
      <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
        {() => error ?? ""}
      </FieldError>
    </Field>
  );
}

function CompanyCoreFields({
  draft,
  fieldErrors,
  onFieldChange,
}: {
  readonly draft: CompanyFormDraft;
  readonly fieldErrors: CompanyFieldErrors;
  readonly onFieldChange: <K extends keyof CompanyFormDraft>(
    key: K,
    value: CompanyFormDraft[K]
  ) => void;
}) {
  const { messages } = usePreferences();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        name="name"
        {...(fieldErrors.name !== undefined ? { invalid: true } : {})}
        className="sm:col-span-2"
      >
        <FieldLabel className="mb-1.5 block text-sm font-medium">
          {messages.onboarding.nameLabel}
        </FieldLabel>
        <Input
          value={draft.name}
          onValueChange={(value) => onFieldChange("name", value)}
          placeholder={messages.onboarding.namePlaceholder}
          autoComplete="organization"
          required
          className={INPUT_CLASS}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => fieldErrors.name ?? ""}
        </FieldError>
      </Field>

      <CurrencySelectField
        value={draft.currency}
        error={fieldErrors.currency}
        onChange={(next) => onFieldChange("currency", next)}
      />

      <Field
        name="defaultTaxRatePercent"
        {...(fieldErrors.defaultTaxRatePercent !== undefined ? { invalid: true } : {})}
      >
        <FieldLabel className="mb-1.5 block text-sm font-medium">
          {messages.onboarding.taxLabel}
        </FieldLabel>
        <Input
          type="number"
          inputMode="decimal"
          min="0"
          max="100"
          step="0.01"
          value={draft.defaultTaxRatePercent}
          onValueChange={(value) => onFieldChange("defaultTaxRatePercent", value)}
          className={`${INPUT_CLASS} tabular-nums`}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => fieldErrors.defaultTaxRatePercent ?? ""}
        </FieldError>
      </Field>

      <Field
        name="defaultLowStockThreshold"
        {...(fieldErrors.defaultLowStockThreshold !== undefined ? { invalid: true } : {})}
      >
        <FieldLabel className="mb-1.5 block text-sm font-medium">
          {messages.onboarding.thresholdLabel}
        </FieldLabel>
        <Input
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={draft.defaultLowStockThreshold}
          onValueChange={(value) =>
            onFieldChange("defaultLowStockThreshold", value)
          }
          className={`${INPUT_CLASS} tabular-nums`}
        />
        <FieldError className="mt-1 text-xs text-[var(--status-danger)]">
          {() => fieldErrors.defaultLowStockThreshold ?? ""}
        </FieldError>
      </Field>
    </div>
  );
}

function CompanyReceiptFields({
  draft,
  onFieldChange,
}: {
  readonly draft: CompanyFormDraft;
  readonly onFieldChange: <K extends keyof CompanyFormDraft>(
    key: K,
    value: CompanyFormDraft[K]
  ) => void;
}) {
  const { messages } = usePreferences();

  return (
    <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
      <div>
        <h2 className="text-sm font-semibold">
          {messages.onboarding.receiptSection}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          {messages.onboarding.receiptHint}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="taxId">
          <FieldLabel className="mb-1.5 block text-sm font-medium">
            {messages.onboarding.taxIdLabel}
          </FieldLabel>
          <Input
            value={draft.taxId}
            onValueChange={(value) => onFieldChange("taxId", value)}
            spellCheck={false}
            placeholder="e.g. J-12345678-9…"
            className={`${INPUT_CLASS} font-mono`}
          />
        </Field>

        <Field name="phone">
          <FieldLabel className="mb-1.5 block text-sm font-medium">
            {messages.onboarding.phoneLabel}
          </FieldLabel>
          <Input
            type="tel"
            inputMode="tel"
            value={draft.phone}
            onValueChange={(value) => onFieldChange("phone", value)}
            placeholder="e.g. +1 555 0100…"
            className={INPUT_CLASS}
          />
        </Field>

        <Field name="address" className="sm:col-span-2">
          <FieldLabel className="mb-1.5 block text-sm font-medium">
            {messages.onboarding.addressLabel}
          </FieldLabel>
          <Input
            value={draft.address}
            onValueChange={(value) => onFieldChange("address", value)}
            placeholder="e.g. Main Street, Local Co-op Plaza…"
            className={INPUT_CLASS}
          />
          <FieldDescription className="mt-1 text-xs text-[var(--text-secondary)]">
            Appears on printed and shared receipts.
          </FieldDescription>
        </Field>
      </div>
    </div>
  );
}

export function CompanyForm({
  initialCompany,
  submitLabel,
  onSubmitValid,
}: CompanyFormProps) {
  const [draft, setDraft] = useState<CompanyFormDraft>(() =>
    buildInitialDraft(initialCompany)
  );
  const [fieldErrors, setFieldErrors] = useState<CompanyFieldErrors>({});

  function updateField<K extends keyof CompanyFormDraft>(
    key: K,
    value: CompanyFormDraft[K]
  ): void {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (key in fieldErrors) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    const validation = validateCompanyInput(draft);
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      return;
    }
    setFieldErrors({});
    onSubmitValid(validation.value);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <CompanyCoreFields
        draft={draft}
        fieldErrors={fieldErrors}
        onFieldChange={updateField}
      />
      <CompanyReceiptFields draft={draft} onFieldChange={updateField} />
      <div className="flex justify-end">
        <Button type="submit" className="activo-btn-primary">
          <span>{submitLabel}</span>
        </Button>
      </div>
    </form>
  );
}

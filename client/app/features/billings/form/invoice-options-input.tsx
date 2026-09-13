import { Plus, Trash2 } from "lucide-react";
import type {
  TBillingAdditionalInformation,
  TBillingInvoiceSettings,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { useI18n } from "~/hooks";

const MAX_ENTRIES = 20;

export type AdditionalInformationDraft = TBillingAdditionalInformation[number];

export const INVOICE_SETTING_KEYS = [
  "hideLineItems",
  "hideFbrDetails",
  "hideBankDetails",
  "hideAutoNote",
  "hideAdditionalInformation",
  "hideDueDate",
] as const satisfies readonly (keyof TBillingInvoiceSettings)[];

/** Entries missing a label or value add nothing to the invoice — drop them. */
export const toAdditionalInformation = (
  entries: AdditionalInformationDraft[],
): TBillingAdditionalInformation =>
  entries
    .map((entry) => ({ label: entry.label.trim(), value: entry.value.trim() }))
    .filter((entry) => entry.label && entry.value);

/**
 * Free-form label/value pairs rendered in the additional information section
 * of the generated invoice.
 */
export function AdditionalInformationInput({
  entries,
  onChange,
}: {
  entries: AdditionalInformationDraft[];
  onChange: (entries: AdditionalInformationDraft[]) => void;
}) {
  const { t } = useI18n();

  const update = (index: number, patch: Partial<AdditionalInformationDraft>) =>
    onChange(
      entries.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)),
    );

  return (
    <div className="space-y-3">
      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
          {t("billings.create.additionalInformation.empty")}
        </p>
      ) : (
        entries.map((entry, index) => (
          <div
            key={index}
            className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[5fr_6fr_auto]"
          >
            <div className="space-y-1.5">
              {index === 0 ? (
                <Label className="text-xs text-muted-foreground">
                  {t("billings.create.additionalInformation.label")}
                </Label>
              ) : null}
              <Input
                value={entry.label}
                placeholder={t("billings.create.additionalInformation.enterLabel")}
                onChange={(e) => update(index, { label: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              {index === 0 ? (
                <Label className="text-xs text-muted-foreground">
                  {t("billings.create.additionalInformation.value")}
                </Label>
              ) : null}
              <Input
                value={entry.value}
                placeholder={t("billings.create.additionalInformation.enterValue")}
                onChange={(e) => update(index, { value: e.target.value })}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive"
              aria-label={t("common.actions.delete")}
              title={t("common.actions.delete")}
              onClick={() => onChange(entries.filter((_, i) => i !== index))}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={entries.length >= MAX_ENTRIES}
        onClick={() => onChange([...entries, { label: "", value: "" }])}
      >
        <Plus className="size-3.5" />
        {t("billings.create.additionalInformation.add")}
      </Button>
    </div>
  );
}

/**
 * The toggles are edited as one value — each switch writes the whole object
 * so turning one on never resets the others.
 */
export function InvoiceSettingsInput({
  value,
  onChange,
}: {
  value: TBillingInvoiceSettings;
  onChange: (value: TBillingInvoiceSettings) => void;
}) {
  const { t } = useI18n();

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {INVOICE_SETTING_KEYS.map((key) => (
        <div
          key={key}
          className="flex items-center justify-between gap-3 rounded-lg border border-border/70 p-3"
        >
          <label
            htmlFor={`invoice-setting-${key}`}
            className="cursor-pointer text-sm select-none"
          >
            {t(`billings.create.invoiceSettings.${key}`)}
          </label>
          <Switch
            id={`invoice-setting-${key}`}
            checked={Boolean(value[key])}
            onCheckedChange={(checked) => onChange({ ...value, [key]: checked })}
          />
        </div>
      ))}
    </div>
  );
}

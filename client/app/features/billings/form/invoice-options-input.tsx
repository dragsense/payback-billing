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

/**
 * Every toggle, grouped the way the invoice reads top to bottom. Twenty-five of
 * them is a lot for one flat wall of switches, so each group collapses.
 *
 * The totals group hides a *row* only — the amount is still in the total, which
 * is why those live apart from the sections that remove content outright.
 */
export const INVOICE_SETTING_GROUPS = [
  {
    key: "sections",
    keys: [
      "hideLineItems",
      "hideFbrDetails",
      "hideBankDetails",
      "hideAutoNote",
      "hideAdditionalInformation",
      "hideDueDate",
      "hideStatus",
    ],
  },
  {
    key: "buyer",
    keys: [
      "hideClientEmail",
      "hideClientPhone",
      "hideClientAddress",
      "hideClientNtn",
      "hideClientStrn",
      "hideBuyerOwnerName",
    ],
  },
  {
    key: "seller",
    keys: [
      "hideSellerAddress",
      "hideSellerEmail",
      "hideSellerPhone",
      "hideSellerNtn",
      "hideSellerStrn",
      "hideSellerOwnerName",
    ],
  },
  {
    key: "filing",
    keys: ["hideHsCode", "hideUoM", "hideSaleType", "hideSroNo", "hideItemNo"],
  },
  {
    key: "totals",
    keys: [
      "hideFedPayable",
      "hideDiscount",
      "hideExtraTax",
      "hideFurtherTax",
      "hideStWithheld",
      "hideAmountInWords",
      "hidePaidAmount",
      "hideConversion",
    ],
  },
] as const satisfies readonly {
  key: string;
  keys: readonly (keyof TBillingInvoiceSettings)[];
}[];

/** Flat list, for anywhere that just needs every key. */
export const INVOICE_SETTING_KEYS = INVOICE_SETTING_GROUPS.flatMap(
  (group) => group.keys,
) as (keyof TBillingInvoiceSettings)[];

/** Payback's default gap above the sheet, in px. */
const DEFAULT_TOP_SPACING = 72;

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
 * The toggles are edited as one value — each switch writes the whole object, so
 * turning one on never resets the others.
 *
 * Groups collapse, and a group's header shows how many of its toggles are on, so
 * a hidden field is still discoverable without opening every group.
 */
export function InvoiceSettingsInput({
  value,
  onChange,
  disabled = false,
}: {
  value: TBillingInvoiceSettings;
  onChange: (value: TBillingInvoiceSettings) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const spacing = value.topSpacing ?? DEFAULT_TOP_SPACING;

  return (
    <div className="space-y-2">
      {INVOICE_SETTING_GROUPS.map((group) => {
        const active = group.keys.filter((key) => Boolean(value[key])).length;
        return (
          <details
            key={group.key}
            className="rounded-lg border border-border/70"
          >
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm font-medium">
              <span>
                {t(`billings.create.invoiceSettings.groups.${group.key}`)}
              </span>
              {active > 0 ? (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {active}
                </span>
              ) : null}
            </summary>
            <div className="grid grid-cols-1 gap-3 border-t border-border/70 p-3 sm:grid-cols-2">
              {group.keys.map((key) => (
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
                    disabled={disabled}
                    onCheckedChange={(checked) =>
                      onChange({ ...value, [key]: checked })
                    }
                  />
                </div>
              ))}
            </div>
          </details>
        );
      })}

      {/* Layout folds like the toggle groups, so the panel reads uniformly. */}
      <details className="rounded-lg border border-border/70">
        <summary className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm font-medium">
          <span>{t("billings.create.invoiceSettings.groups.layout")}</span>
          {spacing !== DEFAULT_TOP_SPACING ? (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {spacing}px
            </span>
          ) : null}
        </summary>
        <div className="border-t border-border/70 p-3">
          {/* Clears a pre-printed letterhead. Payback's default is 72px. */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 p-3">
            <Label htmlFor="invoice-setting-topSpacing" className="text-sm">
              {t("billings.create.invoiceSettings.topSpacing")}
            </Label>
            <Input
              id="invoice-setting-topSpacing"
              type="number"
              min={0}
              max={200}
              disabled={disabled}
              className="h-9 w-24"
              value={spacing}
              onChange={(e) => {
                const next = Number(e.target.value);
                onChange({
                  ...value,
                  topSpacing: Number.isFinite(next)
                    ? Math.min(Math.max(next, 0), 200)
                    : DEFAULT_TOP_SPACING,
                });
              }}
            />
          </div>
        </div>
      </details>
    </div>
  );
}

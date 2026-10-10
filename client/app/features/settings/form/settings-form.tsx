import { useEffect, useState } from "react";
import {
  buildInvoiceNumber,
  canSetCurrencySettings,
  EDateFormat,
  ELanguage,
  ETheme,
  ETimeFormat,
  userPreferencesSchema,
  type IUserPreferences,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useSession } from "~/features/auth";
import { useI18n, useTheme, type Theme } from "~/hooks";
import type { FieldConfigMap } from "~/lib/form";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { resolvePreferences } from "../lib/preferences";

export function SettingsForm({ data, isPending, store }: QueryOpComponentProps) {
  const { t, setLanguage } = useI18n();
  const { setTheme } = useTheme();
  const update = useOp(store, "updateSettings");
  const session = useSession();
  // Currency belongs to whoever issues billings — hidden and never sent otherwise.
  const showCurrency =
    session != null && canSetCurrencySettings(session.user.level);
  const serverPrefs = resolvePreferences(data);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (!savedFlash) return;
    const id = window.setTimeout(() => setSavedFlash(false), 2000);
    return () => window.clearTimeout(id);
  }, [savedFlash]);

  if (update.kind !== "mutation") return null;
  const busy = update.isPending;

  const onSubmit = async (values: IUserPreferences) => {
    setError(null);
    try {
      const { currency, billing, ...rest } = values;
      await update.run(showCurrency ? { ...rest, currency, billing } : rest);
      setTheme(values.theme.theme as Theme);
      setLanguage(values.language);
      setSavedFlash(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("settings.saveFailed"));
    }
  };

  /** Labels/options are translated here; the schema only knows enum values. */
  const fieldConfig: FieldConfigMap<IUserPreferences> = {
    language: {
      type: "select",
      label: t("settings.appearance.language"),
      disabled: busy,
      options: [
        {
          label: t("settings.appearance.languageOptions.en"),
          value: ELanguage.EN,
        },
        {
          label: t("settings.appearance.languageOptions.ur"),
          value: ELanguage.UR,
        },
      ],
    },
    "theme.theme": {
      label: t("settings.appearance.theme"),
      disabled: busy,
      options: [
        { label: t("settings.appearance.themeOptions.light"), value: ETheme.LIGHT },
        { label: t("settings.appearance.themeOptions.dark"), value: ETheme.DARK },
        {
          label: t("settings.appearance.themeOptions.system"),
          value: ETheme.SYSTEM,
        },
      ],
    },
    "time.dateFormat": {
      label: t("settings.time.dateFormat"),
      disabled: busy,
      options: Object.values(EDateFormat).map((fmt) => ({
        label: fmt,
        value: fmt,
      })),
    },
    "time.timeFormat": {
      label: t("settings.time.timeFormat"),
      disabled: busy,
      options: [
        { label: t("settings.time.timeOptions.12h"), value: ETimeFormat.TWELVE_HOUR },
        {
          label: t("settings.time.timeOptions.24h"),
          value: ETimeFormat.TWENTY_FOUR_HOUR,
        },
      ],
    },
    /** Resolved from the browser, not edited here — still submitted. */
    "time.timezone": { type: "hidden" },
    "currency.defaultCurrency": {
      label: t("settings.currency.defaultCurrency"),
      disabled: busy,
    },
    "currency.currencySymbol": {
      label: t("settings.currency.currencySymbol"),
      disabled: busy,
    },
    "billing.invoicePrefix": {
      label: t("settings.billing.prefix"),
      disabled: busy,
    },
    "billing.invoicePostfix": {
      label: t("settings.billing.postfix"),
      disabled: busy,
    },
    "billing.invoiceDateSegment": {
      label: t("settings.billing.dateSegment"),
      disabled: busy,
    },
    "billing.invoiceSequenceFormat": {
      label: t("settings.billing.sequenceFormat"),
      disabled: busy,
    },
    "billing.invoiceSequenceLength": {
      type: "number",
      label: t("settings.billing.sequenceLength"),
      disabled: busy,
    },
    "billing.invoiceSequenceStart": {
      type: "number",
      label: t("settings.billing.sequenceStart"),
      disabled: busy,
    },
    "billing.invoiceSaperatorEnabled": {
      label: t("settings.billing.separator"),
      disabled: busy,
    },
    "notifications.pushEnabled": {
      label: t("settings.notifications.push"),
      placeholder: t("settings.notifications.pushHint"),
      disabled: busy,
    },
  };

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("settings.loading")}</p>
      ) : null}

      <SchemaForm
        // Remount on a server change so the form shows freshly saved values.
        key={JSON.stringify(serverPrefs)}
        schema={userPreferencesSchema}
        depth={1}
        defaultValues={serverPrefs}
        fieldConfig={fieldConfig}
        onSubmit={onSubmit}
        className="grid gap-6"
        footer={({ form }) => (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              disabled={!form.formState.isDirty || busy}
              className="w-fit"
            >
              {busy ? t("settings.submitting") : t("settings.submit")}
            </Button>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            {savedFlash ? (
              <p className="text-sm text-muted-foreground">
                {t("settings.saved")}
              </p>
            ) : null}
          </div>
        )}
      >
        {({ fields, form }) => (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid gap-6">
              <CardPanel
                title={t("settings.appearance.title")}
                description={t("settings.appearance.description")}
              >
                <div className="grid gap-4">
                  {fields["theme.theme"]}
                  {fields.language}
                </div>
              </CardPanel>

              <CardPanel
                title={t("settings.time.title")}
                description={t("settings.time.description")}
              >
                <div className="grid gap-4">
                  {fields["time.dateFormat"]}
                  {fields["time.timeFormat"]}
                  {fields["time.timezone"]}
                </div>
              </CardPanel>
            </div>

            <div className="grid gap-6">
              {showCurrency ? (
                <CardPanel
                  title={t("settings.currency.title")}
                  description={t("settings.currency.description")}
                >
                  <div className="grid gap-4">
                    {fields["currency.defaultCurrency"]}
                    {fields["currency.currencySymbol"]}
                  </div>
                </CardPanel>
              ) : null}

              {showCurrency ? (
                <CardPanel
                  title={t("settings.billing.title")}
                  description={t("settings.billing.description")}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    {fields["billing.invoicePrefix"]}
                    {fields["billing.invoicePostfix"]}
                    {fields["billing.invoiceDateSegment"]}
                    {fields["billing.invoiceSequenceFormat"]}
                    {fields["billing.invoiceSequenceLength"]}
                    {fields["billing.invoiceSequenceStart"]}
                    <div className="sm:col-span-2">
                      {fields["billing.invoiceSaperatorEnabled"]}
                    </div>
                    {/* What the first invoice would be numbered with these settings. */}
                    <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm sm:col-span-2">
                      <span className="text-muted-foreground">
                        {t("settings.billing.preview")}{" "}
                      </span>
                      <span className="font-mono font-medium">
                        {buildInvoiceNumber(form.watch("billing") ?? {}, 0) ||
                          t("settings.billing.previewEmpty")}
                      </span>
                    </p>
                  </div>
                </CardPanel>
              ) : null}

              <CardPanel
                title={t("settings.notifications.title")}
                description={t("settings.notifications.description")}
              >
                <div className="grid gap-3">
                  {fields["notifications.pushEnabled"]}
                </div>
              </CardPanel>
            </div>
          </div>
        )}
      </SchemaForm>
    </>
  );
}

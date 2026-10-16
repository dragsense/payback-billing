import { useEffect, useState } from "react";
import {
  canSetCurrencySettings,
  currencySettingsSchema,
  EDateFormat,
  ELanguage,
  ETheme,
  ETimeFormat,
  userPreferencesSchema,
  type IUserPreferences,
  type TCurrencySettings,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useSession } from "~/features/auth";
import { useI18n, useTheme, type Theme } from "~/hooks";
import type { FieldConfigMap } from "~/lib/form";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { resolvePreferences } from "../lib/preferences";

/** Currency and invoice numbering have their own endpoints — not part of this form. */
const USER_SCHEMA = userPreferencesSchema.omit({ currency: true, billing: true });
type TUserFormValues = Omit<IUserPreferences, "currency" | "billing">;
type TSection = "user" | "currency";

export function SettingsForm({ data, isPending, store }: QueryOpComponentProps) {
  const { t, setLanguage } = useI18n();
  const { setTheme } = useTheme();
  const update = useOp(store, "updateSettings");
  const updateCurrency = useOp(store, "updateCurrencySettings");
  const session = useSession();
  // Currency belongs to whoever issues billings — hidden and never sent otherwise.
  const showCurrency =
    session != null && canSetCurrencySettings(session.user.level);
  const serverPrefs = resolvePreferences(data);
  const [error, setError] = useState<{ section: TSection; message: string } | null>(null);
  const [savedFlash, setSavedFlash] = useState<TSection | null>(null);

  useEffect(() => {
    if (!savedFlash) return;
    const id = window.setTimeout(() => setSavedFlash(null), 2000);
    return () => window.clearTimeout(id);
  }, [savedFlash]);

  if (update.kind !== "mutation" || updateCurrency.kind !== "mutation") {
    return null;
  }
  const busy = update.isPending || updateCurrency.isPending;

  const onSubmit = async (values: TUserFormValues) => {
    setError(null);
    try {
      await update.run({
        language: values.language,
        theme: values.theme,
        time: values.time,
        notifications: values.notifications,
      });
      setTheme(values.theme.theme as Theme);
      setLanguage(values.language);
      setSavedFlash("user");
    } catch (err) {
      setError({
        section: "user",
        message: err instanceof Error ? err.message : t("settings.saveFailed"),
      });
    }
  };

  const onCurrencySubmit = async (values: TCurrencySettings) => {
    setError(null);
    try {
      await updateCurrency.run(values);
      setSavedFlash("currency");
    } catch (err) {
      setError({
        section: "currency",
        message: err instanceof Error ? err.message : t("settings.saveFailed"),
      });
    }
  };

  const saveFooter = (section: TSection, dirty: boolean) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="submit" disabled={!dirty || busy} className="w-fit">
        {busy ? t("settings.submitting") : t("settings.submit")}
      </Button>
      {error?.section === section ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : null}
      {savedFlash === section ? (
        <p className="text-sm text-muted-foreground">{t("settings.saved")}</p>
      ) : null}
    </div>
  );

  /** Labels/options are translated here; the schema only knows enum values. */
  const fieldConfig: FieldConfigMap<TUserFormValues> = {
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
    "notifications.pushEnabled": {
      label: t("settings.notifications.push"),
      placeholder: t("settings.notifications.pushHint"),
      disabled: busy,
    },
  };

  const currencyFieldConfig: FieldConfigMap<TCurrencySettings> = {
    defaultCurrency: {
      label: t("settings.currency.defaultCurrency"),
      disabled: busy,
    },
    currencySymbol: {
      label: t("settings.currency.currencySymbol"),
      disabled: busy,
    },
  };

  const { currency: _currency, billing: _billing, ...userPrefs } = serverPrefs;

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("settings.loading")}</p>
      ) : null}

      <SchemaForm
        // Remount on a server change so the form shows freshly saved values.
        key={JSON.stringify(userPrefs)}
        schema={USER_SCHEMA}
        depth={1}
        defaultValues={userPrefs}
        fieldConfig={fieldConfig}
        onSubmit={onSubmit}
        className="grid gap-6"
        footer={({ form }) => saveFooter("user", form.formState.isDirty)}
      >
        {({ fields }) => (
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

      {showCurrency ? (
        <SchemaForm
          key={JSON.stringify(serverPrefs.currency)}
          schema={currencySettingsSchema}
          defaultValues={serverPrefs.currency}
          fieldConfig={currencyFieldConfig}
          onSubmit={onCurrencySubmit}
        >
          {({ fields, form }) => (
            <CardPanel
              title={t("settings.currency.title")}
              description={t("settings.currency.description")}
            >
              <div className="grid gap-4">
                {fields.defaultCurrency}
                {fields.currencySymbol}
                {saveFooter("currency", form.formState.isDirty)}
              </div>
            </CardPanel>
          )}
        </SchemaForm>
      ) : null}
    </>
  );
}

import { useEffect, useState } from "react";
import {
  currencySettingsSchema,
  resolveCurrencySettings,
  type ICurrencySettings,
  type TUpdateCurrencySettingsData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { FieldConfigMap } from "~/lib/form";
import { useOp, type QueryOpComponentProps } from "~/ops";

/** Default currency for billing amounts — the route limits it to whoever issues billings. */
export function CurrencySettingsForm({ data, isPending, store }: QueryOpComponentProps) {
  const { t } = useI18n();
  const update = useOp(store, "updateCurrencySettings");
  const currency = (data as ICurrencySettings | undefined) ?? resolveCurrencySettings(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const id = window.setTimeout(() => setSaved(false), 2000);
    return () => window.clearTimeout(id);
  }, [saved]);

  if (update.kind !== "mutation") return null;
  const busy = update.isPending;

  const onSubmit = async (values: TUpdateCurrencySettingsData) => {
    setError(null);
    try {
      await update.run(values);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("settings.saveFailed"));
    }
  };

  const fieldConfig: FieldConfigMap<ICurrencySettings> = {
    defaultCurrency: {
      label: t("settings.currency.defaultCurrency"),
      disabled: busy,
    },
    currencySymbol: {
      label: t("settings.currency.currencySymbol"),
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
        key={JSON.stringify(currency)}
        schema={currencySettingsSchema}
        defaultValues={currency}
        fieldConfig={fieldConfig}
        onSubmit={onSubmit}
      >
        {({ fields, form }) => (
          <CardPanel
            title={t("settings.currency.title")}
            description={t("settings.currency.description")}
          >
            <div className="grid gap-4">
              {fields.defaultCurrency}
              {fields.currencySymbol}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  disabled={!form.formState.isDirty || busy}
                  className="w-fit"
                >
                  {busy ? t("settings.submitting") : t("settings.submit")}
                </Button>
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                {saved ? (
                  <p className="text-sm text-muted-foreground">{t("settings.saved")}</p>
                ) : null}
              </div>
            </div>
          </CardPanel>
        )}
      </SchemaForm>
    </>
  );
}

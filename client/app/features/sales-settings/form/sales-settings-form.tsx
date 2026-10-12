import { useEffect, useState, type ReactNode } from "react";
import {
  ECreditLimitPolicy,
  resolveSalesSettings,
  salesSettingsSchema,
  type ISalesSettings,
  type TUpdateSalesSettingsData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { FieldConfigMap } from "~/lib/form";
import type { TranslationKey } from "~/locales";
import { useOp, type QueryOpComponentProps } from "~/ops";

/** The switches, in the order and groups the page shows them. */
const SECTIONS = [
  { key: "money", names: ["clientReceipts", "linkedReturns"] },
  { key: "credit", names: ["creditControl", "creditLimitPolicy"] },
] as const;

type TFieldName = (typeof SECTIONS)[number]["names"][number];

const FIELD_NAMES: TFieldName[] = SECTIONS.flatMap((section) => [
  ...section.names,
]);

/** A switch with the sentence that says what turning it on does. */
function SettingRow({ control, hint }: { control: ReactNode; hint: string }) {
  return (
    <div className="space-y-1">
      {control}
      <p className="text-xs leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

export function SalesSettingsForm({
  data,
  isPending,
  isError,
  error: loadError,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const update = useOp(store, "updateSalesSettings");
  const settings = resolveSalesSettings(
    data as Record<string, unknown> | undefined,
  );
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (!savedFlash) return;
    const id = window.setTimeout(() => setSavedFlash(false), 2000);
    return () => window.clearTimeout(id);
  }, [savedFlash]);

  if (update.kind !== "mutation") return null;
  const busy = update.isPending;
  const readOnly = !update.allowed;

  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {loadError instanceof Error
          ? loadError.message
          : t("salesSettings.loadFailed")}
      </p>
    );
  }

  const onSubmit = async (values: ISalesSettings) => {
    setError(null);
    try {
      await update.run(values as TUpdateSalesSettingsData);
      setSavedFlash(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("salesSettings.failed"));
    }
  };

  const fieldConfig: FieldConfigMap<ISalesSettings> = Object.fromEntries(
    FIELD_NAMES.map((name) => [
      name,
      {
        label: t(`salesSettings.fields.${name}` as TranslationKey),
        disabled: (values: ISalesSettings) =>
          busy ||
          readOnly ||
          (name === "creditLimitPolicy" && !values.creditControl),
        ...(name === "creditLimitPolicy"
          ? {
              type: "select" as const,
              options: Object.values(ECreditLimitPolicy).map((value) => ({
                value,
                label: t(`salesSettings.policies.${value}` as TranslationKey),
              })),
            }
          : {}),
      },
    ]),
  );

  const hint = (name: TFieldName) =>
    t(`salesSettings.hints.${name}` as TranslationKey);

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("common.status.loading")}
        </p>
      ) : null}
      {readOnly ? (
        <p className="text-sm text-muted-foreground">
          {t("salesSettings.readOnly")}
        </p>
      ) : null}

      <SchemaForm
        // Remount on a server change so the form shows freshly saved values.
        key={JSON.stringify(settings)}
        schema={salesSettingsSchema}
        defaultValues={settings}
        fieldConfig={fieldConfig}
        onSubmit={onSubmit}
        className="grid gap-6"
        footer={({ form }) =>
          readOnly ? null : (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={!form.formState.isDirty || busy}
                className="w-fit"
              >
                {busy ? t("salesSettings.saving") : t("salesSettings.save")}
              </Button>
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              {savedFlash ? (
                <p className="text-sm text-muted-foreground">
                  {t("salesSettings.saved")}
                </p>
              ) : null}
            </div>
          )
        }
      >
        {({ fields }) => (
          <div className="grid gap-6 lg:grid-cols-2">
            {SECTIONS.map((section) => (
              <CardPanel
                key={section.key}
                title={t(
                  `salesSettings.sections.${section.key}` as TranslationKey,
                )}
              >
                <div className="grid gap-4">
                  {section.names.map((name) => (
                    <SettingRow
                      key={name}
                      control={fields[name]}
                      hint={hint(name)}
                    />
                  ))}
                </div>
              </CardPanel>
            ))}
          </div>
        )}
      </SchemaForm>
    </>
  );
}

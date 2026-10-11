import { useEffect, useState, type ReactNode } from "react";
import {
  ENegativeStockPolicy,
  inventorySettingsSchema,
  resolveInventorySettings,
  type IInventorySettings,
  type TUpdateInventorySettingsData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { FieldConfigMap } from "~/lib/form";
import type { TranslationKey } from "~/locales";
import { useOp, type QueryOpComponentProps } from "~/ops";

/** The switches, in the order and groups the page shows them. */
const SECTIONS = [
  { key: "purchasing", names: ["poRequired", "separateGrn", "landedCost"] },
  { key: "storage", names: ["multiWarehouse", "binLocations"] },
  { key: "tracking", names: ["batchTracking", "serialTracking", "multiUnit"] },
  {
    key: "control",
    names: ["negativeStockPolicy", "approvalWorkflow", "approvalThreshold"],
  },
  { key: "tax", names: ["defaultSalesTaxRate", "furtherTaxRate"] },
] as const;

type TFieldName = (typeof SECTIONS)[number]["names"][number] | "inventoryEnabled";

const FIELD_NAMES: TFieldName[] = [
  "inventoryEnabled",
  ...SECTIONS.flatMap((section) => [...section.names]),
];

/** A switch with the sentence that says what turning it on does. */
function SettingRow({ control, hint }: { control: ReactNode; hint: string }) {
  return (
    <div className="space-y-1">
      {control}
      <p className="text-xs leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

export function InventorySettingsForm({
  data,
  isPending,
  isError,
  error: loadError,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const update = useOp(store, "updateInventorySettings");
  const settings = resolveInventorySettings(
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
          : t("inventorySettings.loadFailed")}
      </p>
    );
  }

  const onSubmit = async (values: IInventorySettings) => {
    setError(null);
    try {
      // `enabledAt` is the server's to stamp, never sent back.
      const { enabledAt: _enabledAt, ...body } = values;
      await update.run(body as TUpdateInventorySettingsData);
      setSavedFlash(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("inventorySettings.failed"),
      );
    }
  };

  const fieldConfig: FieldConfigMap<IInventorySettings> = Object.fromEntries(
    FIELD_NAMES.map((name) => [
      name,
      {
        label: t(`inventorySettings.fields.${name}` as TranslationKey),
        // Nothing else means anything until inventory itself is on.
        disabled: (values: IInventorySettings) =>
          busy ||
          readOnly ||
          (name !== "inventoryEnabled" && !values.inventoryEnabled) ||
          (name === "approvalThreshold" && !values.approvalWorkflow),
        ...(name === "negativeStockPolicy"
          ? {
              type: "select" as const,
              options: Object.values(ENegativeStockPolicy).map((value) => ({
                value,
                label: t(`inventorySettings.policies.${value}` as TranslationKey),
              })),
            }
          : {}),
      },
    ]),
  );

  const hint = (name: TFieldName) =>
    t(`inventorySettings.hints.${name}` as TranslationKey);

  return (
    <>
      {isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("common.status.loading")}
        </p>
      ) : null}
      {readOnly ? (
        <p className="text-sm text-muted-foreground">
          {t("inventorySettings.readOnly")}
        </p>
      ) : null}

      <SchemaForm
        // Remount on a server change so the form shows freshly saved values.
        key={JSON.stringify(settings)}
        schema={inventorySettingsSchema}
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
                {busy
                  ? t("inventorySettings.saving")
                  : t("inventorySettings.save")}
              </Button>
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              {savedFlash ? (
                <p className="text-sm text-muted-foreground">
                  {t("inventorySettings.saved")}
                </p>
              ) : null}
            </div>
          )
        }
      >
        {({ fields }) => (
          <div className="grid gap-6">
            <CardPanel
              title={t("inventorySettings.sections.master")}
              description={
                settings.enabledAt
                  ? t("inventorySettings.enabledSince", {
                      date: formatDate(settings.enabledAt),
                    })
                  : undefined
              }
            >
              <SettingRow
                control={fields.inventoryEnabled}
                hint={hint("inventoryEnabled")}
              />
            </CardPanel>

            <div className="grid gap-6 lg:grid-cols-2">
              {SECTIONS.map((section) => (
                <CardPanel
                  key={section.key}
                  title={t(
                    `inventorySettings.sections.${section.key}` as TranslationKey,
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
          </div>
        )}
      </SchemaForm>
    </>
  );
}

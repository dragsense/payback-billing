import { useEffect, useState, type ReactNode } from "react";
import {
  buildInvoiceNumber,
  ECreditLimitPolicy,
  invoiceSettingsSchema,
  resolveSalesSettings,
  salesSettingsSchema,
  type ISalesSettings,
  type TUpdateInvoiceSettingsData,
  type TUpdateSalesSettingsData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { InvoiceSettingsInput } from "~/features/billings/form/invoice-options-input";
import type { FieldConfigMap } from "~/lib/form";
import type { TranslationKey } from "~/locales";
import { useOp, type QueryOpComponentProps } from "~/ops";

const MONEY_SCHEMA = salesSettingsSchema.pick({
  clientReceipts: true,
  linkedReturns: true,
});
const CREDIT_SCHEMA = salesSettingsSchema.pick({
  creditControl: true,
  creditLimitPolicy: true,
});
// Not picked from `salesSettingsSchema`: there these blocks are marked hidden,
// which would hide every numbering input.
const INVOICE_SCHEMA = invoiceSettingsSchema;

type TMoneySettings = Pick<ISalesSettings, "clientReceipts" | "linkedReturns">;
type TCreditSettings = Pick<
  ISalesSettings,
  "creditControl" | "creditLimitPolicy"
>;
type TInvoiceSettings = Pick<
  ISalesSettings,
  "globalInvoiceSettings" | "invoiceNumbering"
>;
type TSection = "money" | "credit" | "invoice";
type TSaveState = {
  section: TSection;
  error?: string;
  saved: boolean;
};

/** A switch with the sentence that says what turning it on does. */
function SettingRow({ control, hint }: { control: ReactNode; hint: string }) {
  return (
    <div className="space-y-1">
      {control}
      <p className="text-xs leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

function SaveFeedback({
  section,
  state,
  t,
}: {
  section: TSection;
  state: TSaveState | null;
  t: ReturnType<typeof useI18n>["t"];
}) {
  if (!state || state.section !== section) return null;
  return state.error ? (
    <p className="text-sm text-destructive">{state.error}</p>
  ) : (
    <p className="text-sm text-muted-foreground">{t("salesSettings.saved")}</p>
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
  const updateInvoice = useOp(store, "updateInvoiceSettings");
  const settings = resolveSalesSettings(
    data as Record<string, unknown> | undefined,
  );
  const [saveState, setSaveState] = useState<TSaveState | null>(null);

  useEffect(() => {
    if (!saveState?.saved) return;
    const id = window.setTimeout(() => setSaveState(null), 2000);
    return () => window.clearTimeout(id);
  }, [saveState]);

  if (update.kind !== "mutation" || updateInvoice.kind !== "mutation") {
    return null;
  }
  const busy = update.isPending || updateInvoice.isPending;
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

  const save = async (
    section: TSection,
    values: TUpdateSalesSettingsData | TUpdateInvoiceSettingsData,
  ) => {
    setSaveState(null);
    try {
      await (section === "invoice" ? updateInvoice : update).run(values);
      setSaveState({ section, saved: true });
    } catch (err) {
      setSaveState({
        section,
        saved: false,
        error: err instanceof Error ? err.message : t("salesSettings.failed"),
      });
    }
  };

  const moneyFieldConfig: FieldConfigMap<TMoneySettings> = {
    clientReceipts: {
      label: t("salesSettings.fields.clientReceipts"),
      disabled: busy || readOnly,
    },
    linkedReturns: {
      label: t("salesSettings.fields.linkedReturns"),
      disabled: busy || readOnly,
    },
  };

  const creditFieldConfig: FieldConfigMap<TCreditSettings> = {
    creditControl: {
      label: t("salesSettings.fields.creditControl"),
      disabled: busy || readOnly,
    },
    creditLimitPolicy: {
      label: t("salesSettings.fields.creditLimitPolicy"),
      disabled: (values) => busy || readOnly || !values.creditControl,
      type: "select",
      options: Object.values(ECreditLimitPolicy).map((value) => ({
        value,
        label: t(`salesSettings.policies.${value}` as TranslationKey),
      })),
    },
  };

  const invoiceFieldConfig: FieldConfigMap<TInvoiceSettings> = {
    "invoiceNumbering.invoicePrefix": {
      label: t("settings.billing.prefix"),
      disabled: busy || readOnly,
    },
    "invoiceNumbering.invoicePostfix": {
      label: t("settings.billing.postfix"),
      disabled: busy || readOnly,
    },
    "invoiceNumbering.invoiceDateSegment": {
      label: t("settings.billing.dateSegment"),
      disabled: busy || readOnly,
    },
    "invoiceNumbering.invoiceSequenceFormat": {
      label: t("settings.billing.sequenceFormat"),
      disabled: busy || readOnly,
    },
    "invoiceNumbering.invoiceSequenceLength": {
      type: "number",
      label: t("settings.billing.sequenceLength"),
      disabled: busy || readOnly,
    },
    "invoiceNumbering.invoiceSequenceStart": {
      type: "number",
      label: t("settings.billing.sequenceStart"),
      disabled: busy || readOnly,
    },
    "invoiceNumbering.invoiceSaperatorEnabled": {
      label: t("settings.billing.separator"),
      disabled: busy || readOnly,
    },
  };

  const hint = (
    name:
      | "clientReceipts"
      | "linkedReturns"
      | "creditControl"
      | "creditLimitPolicy",
  ) => t(`salesSettings.hints.${name}` as TranslationKey);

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

      <div className="grid gap-6 lg:grid-cols-2">
        <SchemaForm
          className="h-full"
          key={JSON.stringify({
            clientReceipts: settings.clientReceipts,
            linkedReturns: settings.linkedReturns,
          })}
          schema={MONEY_SCHEMA}
          defaultValues={{
            clientReceipts: settings.clientReceipts,
            linkedReturns: settings.linkedReturns,
          }}
          fieldConfig={moneyFieldConfig}
          onSubmit={(values) => save("money", values)}
        >
          {({ fields, form }) => (
            <CardPanel title={t("salesSettings.sections.money")}>
              <div className="grid gap-4">
                <SettingRow
                  control={fields.clientReceipts}
                  hint={hint("clientReceipts")}
                />
                <SettingRow
                  control={fields.linkedReturns}
                  hint={hint("linkedReturns")}
                />
                <div className="flex flex-wrap items-center gap-3">
                  {readOnly ? null : (
                    <Button
                      type="submit"
                      disabled={!form.formState.isDirty || busy}
                      className="w-fit"
                    >
                      {busy
                        ? t("salesSettings.saving")
                        : t("salesSettings.save")}
                    </Button>
                  )}
                  <SaveFeedback section="money" state={saveState} t={t} />
                </div>
              </div>
            </CardPanel>
          )}
        </SchemaForm>

        <SchemaForm
          className="h-full"
          key={JSON.stringify({
            creditControl: settings.creditControl,
            creditLimitPolicy: settings.creditLimitPolicy,
          })}
          schema={CREDIT_SCHEMA}
          defaultValues={{
            creditControl: settings.creditControl,
            creditLimitPolicy: settings.creditLimitPolicy,
          }}
          fieldConfig={creditFieldConfig}
          onSubmit={(values) => save("credit", values)}
        >
          {({ fields, form }) => (
            <CardPanel title={t("salesSettings.sections.credit")}>
              <div className="grid gap-4">
                <SettingRow
                  control={fields.creditControl}
                  hint={hint("creditControl")}
                />
                <SettingRow
                  control={fields.creditLimitPolicy}
                  hint={hint("creditLimitPolicy")}
                />
                <div className="flex flex-wrap items-center gap-3">
                  {readOnly ? null : (
                    <Button
                      type="submit"
                      disabled={!form.formState.isDirty || busy}
                      className="w-fit"
                    >
                      {busy
                        ? t("salesSettings.saving")
                        : t("salesSettings.save")}
                    </Button>
                  )}
                  <SaveFeedback section="credit" state={saveState} t={t} />
                </div>
              </div>
            </CardPanel>
          )}
        </SchemaForm>

        <SchemaForm
          className="lg:col-span-2"
          key={JSON.stringify({
            globalInvoiceSettings: settings.globalInvoiceSettings,
            invoiceNumbering: settings.invoiceNumbering,
          })}
          schema={INVOICE_SCHEMA}
          depth={1}
          defaultValues={{
            globalInvoiceSettings: settings.globalInvoiceSettings,
            invoiceNumbering: settings.invoiceNumbering,
          }}
          fieldConfig={invoiceFieldConfig}
          onSubmit={(values) => save("invoice", values)}
        >
          {({ fields, form }) => (
            <CardPanel title={t("salesSettings.sections.invoice")}>
              <div className="space-y-4">
                <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-3">
                  <p className="text-xs leading-snug text-muted-foreground">
                    {t("salesSettings.hints.globalInvoiceSettings")}
                  </p>
                  <InvoiceSettingsInput
                    value={form.watch("globalInvoiceSettings") ?? {}}
                    disabled={busy || readOnly}
                    onChange={(value) =>
                      form.setValue("globalInvoiceSettings", value, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  />
                </div>
                <div className="space-y-3">
                  <div>
                    <h3 className="text-sm font-medium">
                      {t("settings.billing.title")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {t("settings.billing.description")}
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {fields["invoiceNumbering.invoicePrefix"]}
                    {fields["invoiceNumbering.invoicePostfix"]}
                    {fields["invoiceNumbering.invoiceDateSegment"]}
                    {fields["invoiceNumbering.invoiceSequenceFormat"]}
                    {fields["invoiceNumbering.invoiceSequenceLength"]}
                    {fields["invoiceNumbering.invoiceSequenceStart"]}
                    <div className="sm:col-span-2">
                      {fields["invoiceNumbering.invoiceSaperatorEnabled"]}
                    </div>
                    <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm sm:col-span-2">
                      <span className="text-muted-foreground">
                        {t("settings.billing.preview")}{" "}
                      </span>
                      <span className="font-mono font-medium">
                        {buildInvoiceNumber(
                          form.watch("invoiceNumbering"),
                          0,
                        ) || t("settings.billing.previewEmpty")}
                      </span>
                    </p>
                  </div>
                </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {readOnly ? null : (
                    <Button
                      type="submit"
                      disabled={!form.formState.isDirty || busy}
                      className="w-fit"
                    >
                      {busy
                        ? t("salesSettings.saving")
                        : t("salesSettings.save")}
                    </Button>
                  )}
                  <SaveFeedback section="invoice" state={saveState} t={t} />
                </div>
              </div>
            </CardPanel>
          )}
        </SchemaForm>
      </div>
    </>
  );
}

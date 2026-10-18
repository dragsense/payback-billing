import { updateBillingFormSchema } from "@payback-billing/contracts";
import { z } from "zod";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useCurrencyFormat } from "~/features/settings";
import type { MutationOpComponentProps } from "~/ops";
import type { TBillingWithDetails } from "../api";
import { ConversionRateHint } from "./conversion-rate-input";

/** Only the general-info fields — title, description, dates, currency, refs, notes. */
const generalInfoSchema = updateBillingFormSchema.pick({
  title: true,
  description: true,
  billingCurrency: true,
  conversionRate: true,
  issueDate: true,
  dueDate: true,
  notes: true,
}).extend({
  invoiceRef: z
    .preprocess(
      (v) => (v === "" || v === undefined || v === null ? null : v),
      z.string().trim().max(50).nullable().optional(),
    ),
});

type Payload = Partial<TBillingWithDetails> & { id?: string };

export function EditGeneralInfoModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as Payload;
  // The rate converts into the currency it was saved against; a billing
  // without one yet converts into the default currency.
  const { currency: defaultCurrency } = useCurrencyFormat();
  const rateCurrency = row.conversionCurrency ?? defaultCurrency;

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("billings.editGeneralInfo.title")}
      description={t("billings.editGeneralInfo.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.editGeneralInfo.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="edit-general-info-form"
            disabled={isPending}
          >
            {isPending
              ? t("billings.editGeneralInfo.submitting")
              : t("billings.editGeneralInfo.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="edit-general-info-form"
        schema={generalInfoSchema}
        defaultValues={{
          title: row.title ?? "",
          description: row.description ?? "",
          billingCurrency: row.billingCurrency,
          conversionRate:
            row.conversionRate != null ? Number(row.conversionRate) : null,
          issueDate: row.issueDate ? new Date(row.issueDate) : undefined,
          dueDate: row.dueDate ? new Date(row.dueDate) : undefined,
          invoiceRef: row.invoiceRef ?? "",
          notes: row.notes ?? "",
        }}
        fieldConfig={{
          title: { label: t("common.fields.title") },
          description: { label: t("common.fields.description") },
          billingCurrency: { label: t("common.fields.billingCurrency") },
          conversionRate: {
            label: t("billings.fields.conversionRate"),
            hidden: (values) => values.billingCurrency === rateCurrency,
          },
          issueDate: { label: t("billings.fields.issuedAt") },
          dueDate: { label: t("billings.fields.dueDate") },
          invoiceRef: { label: t("billings.fields.invoice") },
          notes: { label: t("common.fields.notes") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          await submit({
            id: row.id,
            ...values,
            conversionRate:
              values.billingCurrency === rateCurrency
                ? null
                : (values.conversionRate ?? null),
          });
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <div className="sm:col-span-2">{fields.title}</div>
            <div className="sm:col-span-2">{fields.description}</div>
            {fields.billingCurrency}
            {form.watch("billingCurrency") !== rateCurrency ? (
              <div>
                {fields.conversionRate}
                <ConversionRateHint
                  currency={form.watch("billingCurrency") ?? ""}
                  target={rateCurrency}
                  value={form.watch("conversionRate")}
                  onUse={(rate) =>
                    form.setValue("conversionRate", rate, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  disabled={isPending}
                />
              </div>
            ) : null}
            {fields.issueDate}
            {fields.dueDate}
            {fields.invoiceRef}
            <div className="sm:col-span-2">{fields.notes}</div>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}

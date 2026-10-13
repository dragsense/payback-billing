import { updateBillingFormSchema } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { taxLookupFields } from "~/features/lookups";
import type { MutationOpComponentProps } from "~/ops";
import type { IBillingWithDetails } from "../api";

/** Tax-rate and filing-detail fields only. */
const taxAmountsSchema = updateBillingFormSchema.pick({
  type: true,
  taxRate: true,
  bedTax: true,
  extraTax: true,
  furtherTax: true,
  fedPayable: true,
  discount: true,
  stWithheldAtSource: true,
  hsCode: true,
  uoM: true,
  saleType: true,
  sroNo: true,
  itemNo: true,
});

type Payload = Partial<IBillingWithDetails> & { id?: string };

export function EditTaxAmountsModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as Payload;

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("billings.editTaxAmounts.title")}
      description={t("billings.editTaxAmounts.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.editTaxAmounts.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="edit-tax-amounts-form"
            disabled={isPending}
          >
            {isPending
              ? t("billings.editTaxAmounts.submitting")
              : t("billings.editTaxAmounts.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="edit-tax-amounts-form"
        schema={taxAmountsSchema}
        defaultValues={{
          type: row.type,
          taxRate: (row.taxRate != null
            ? String(Number(row.taxRate))
            : "") as unknown as number,
          bedTax: row.bedTax != null ? Number(row.bedTax) : null,
          extraTax: row.extraTax != null ? Number(row.extraTax) : null,
          furtherTax: row.furtherTax != null ? Number(row.furtherTax) : null,
          fedPayable: row.fedPayable != null ? Number(row.fedPayable) : null,
          discount: row.discount != null ? Number(row.discount) : null,
          stWithheldAtSource:
            row.stWithheldAtSource != null
              ? Number(row.stWithheldAtSource)
              : null,
          hsCode: row.hsCode ?? "",
          uoM: row.uoM ?? "",
          saleType: row.saleType ?? "",
          sroNo: row.sroNo ?? "",
          itemNo: row.itemNo ?? "",
        }}
        fieldConfig={{
          ...taxLookupFields(store, t),
          type: { label: t("common.fields.type") },
          taxRate: { label: t("invoiceTax.taxRate") },
          bedTax: { label: t("invoiceTax.bedTax") },
          extraTax: { label: t("invoiceTax.extraTax") },
          furtherTax: { label: t("invoiceTax.furtherTax") },
          fedPayable: { label: t("invoiceTax.fedPayable") },
          discount: { label: t("invoiceTax.discount") },
          stWithheldAtSource: { label: t("invoiceTax.stWithheldAtSource") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.type}
            {fields.taxRate}
            {fields.bedTax}
            {fields.extraTax}
            {fields.furtherTax}
            {fields.fedPayable}
            {fields.discount}
            {fields.stWithheldAtSource}
            {fields.hsCode}
            {fields.uoM}
            {fields.saleType}
            {fields.sroNo}
            {fields.itemNo}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}

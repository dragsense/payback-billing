import { payBillingSchema, type IBilling } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

/** Opened from either the billings list (row) or the detail page (full row). */
type PayPayload = Partial<IBilling> & { id: string };

export function PayBillingModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as PayPayload;

  if (!isOpen || !row.id) return null;

  const remaining = Math.max(
    0,
    Number(row.amount ?? 0) - Number(row.paidAmount ?? 0),
  );

  return (
    <Modal
      open={isOpen}
      title={t("billings.pay.title")}
      description={row.title ?? t("billings.pay.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.pay.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="pay-billing-form" disabled={isPending}>
            {isPending ? t("billings.pay.submitting") : t("billings.pay.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="pay-billing-form"
        schema={payBillingSchema}
        defaultValues={{
          paidAmount: remaining,
          method: "",
          note: "",
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.paidAmount}
            {fields.method}
            {fields.note}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}

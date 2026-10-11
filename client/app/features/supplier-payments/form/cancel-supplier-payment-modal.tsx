import {
  cancelSupplierPaymentSchema,
  type TCancelSupplierPaymentData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isSupplierPayment } from "./supplier-payment-form-modal";

/** Asks why — the reason stays on the cancelled payment. */
export function CancelSupplierPaymentModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isSupplierPayment(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("supplierPayments.cancel.title", { number: row.documentNo })}
      description={t("supplierPayments.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("supplierPayments.cancel.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.back")}
          </Button>
          <Button
            type="submit"
            variant="destructive"
            form="cancel-supplier-payment-form"
            disabled={isPending}
          >
            {isPending
              ? t("supplierPayments.cancel.submitting")
              : t("supplierPayments.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-supplier-payment-form"
        schema={cancelSupplierPaymentSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("supplierPayments.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({
            id: row.id,
            ...values,
          } as TCancelSupplierPaymentData & { id: string });
          close();
        }}
      />
    </Modal>
  );
}

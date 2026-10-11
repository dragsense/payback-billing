import {
  cancelPurchaseReturnSchema,
  type TCancelPurchaseReturnData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isPurchaseReturn } from "./purchase-return-form-modal";

/** Asks why — the reason goes on the reversing ledger entries. */
export function CancelPurchaseReturnModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isPurchaseReturn(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("purchaseReturns.cancel.title", { number: row.documentNo })}
      description={t("purchaseReturns.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("purchaseReturns.cancel.failed")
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
            form="cancel-purchase-return-form"
            disabled={isPending}
          >
            {isPending
              ? t("purchaseReturns.cancel.submitting")
              : t("purchaseReturns.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-purchase-return-form"
        schema={cancelPurchaseReturnSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("purchaseReturns.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelPurchaseReturnData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

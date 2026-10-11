import {
  cancelPurchaseOrderSchema,
  type TCancelPurchaseOrderData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isPurchaseOrder } from "./purchase-order-form-modal";

/** Asks why — the reason stays on the cancelled order. */
export function CancelPurchaseOrderModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isPurchaseOrder(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("purchaseOrders.cancel.title", { number: row.documentNo })}
      description={t("purchaseOrders.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("purchaseOrders.cancel.failed")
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
            form="cancel-purchase-order-form"
            disabled={isPending}
          >
            {isPending
              ? t("purchaseOrders.cancel.submitting")
              : t("purchaseOrders.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-purchase-order-form"
        schema={cancelPurchaseOrderSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("purchaseOrders.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelPurchaseOrderData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

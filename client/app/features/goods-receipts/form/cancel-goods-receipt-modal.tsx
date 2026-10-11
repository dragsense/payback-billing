import {
  cancelGoodsReceiptSchema,
  type TCancelGoodsReceiptData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isGoodsReceipt } from "./goods-receipt-form-modal";

/** Asks why — the reason goes on the reversing ledger entries. */
export function CancelGoodsReceiptModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isGoodsReceipt(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("goodsReceipts.cancel.title", { number: row.documentNo })}
      description={t("goodsReceipts.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("goodsReceipts.cancel.failed")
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
            form="cancel-goods-receipt-form"
            disabled={isPending}
          >
            {isPending
              ? t("goodsReceipts.cancel.submitting")
              : t("goodsReceipts.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-goods-receipt-form"
        schema={cancelGoodsReceiptSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("goodsReceipts.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelGoodsReceiptData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

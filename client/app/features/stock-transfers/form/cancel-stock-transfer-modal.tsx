import {
  cancelStockTransferSchema,
  type TCancelStockTransferData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isStockTransfer } from "./stock-transfer-form-modal";

/** Asks why — the reason goes on the reversing ledger entries. */
export function CancelStockTransferModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isStockTransfer(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("stockTransfers.cancel.title", { number: row.documentNo })}
      description={t("stockTransfers.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("stockTransfers.cancel.failed")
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
            form="cancel-stock-transfer-form"
            disabled={isPending}
          >
            {isPending
              ? t("stockTransfers.cancel.submitting")
              : t("stockTransfers.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-stock-transfer-form"
        schema={cancelStockTransferSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("stockTransfers.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelStockTransferData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

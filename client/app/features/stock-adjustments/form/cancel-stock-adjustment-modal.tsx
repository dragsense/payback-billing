import {
  cancelStockAdjustmentSchema,
  type TCancelStockAdjustmentData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isStockAdjustment } from "./stock-adjustment-form-modal";

/** Asks why — the reason goes on the reversing ledger entries. */
export function CancelStockAdjustmentModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isStockAdjustment(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("stockAdjustments.cancel.title", { number: row.documentNo })}
      description={t("stockAdjustments.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("stockAdjustments.cancel.failed")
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
            form="cancel-stock-adjustment-form"
            disabled={isPending}
          >
            {isPending
              ? t("stockAdjustments.cancel.submitting")
              : t("stockAdjustments.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-stock-adjustment-form"
        schema={cancelStockAdjustmentSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("stockAdjustments.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelStockAdjustmentData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

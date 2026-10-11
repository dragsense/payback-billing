import {
  cancelOpeningStockSchema,
  type TCancelOpeningStockData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isOpeningStock } from "./opening-stock-form-modal";

/** Asks why — the reason goes on the reversing ledger entries. */
export function CancelOpeningStockModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isOpeningStock(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("openingStocks.cancel.title", { number: row.documentNo })}
      description={t("openingStocks.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("openingStocks.cancel.failed")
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
            form="cancel-opening-stock-form"
            disabled={isPending}
          >
            {isPending
              ? t("openingStocks.cancel.submitting")
              : t("openingStocks.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-opening-stock-form"
        schema={cancelOpeningStockSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("openingStocks.view.cancelReason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelOpeningStockData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

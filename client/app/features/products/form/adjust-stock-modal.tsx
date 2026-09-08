import {
  adjustProductStockSchema,
  type TAdjustProductStockData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isProduct } from "./product-form-modal";

export function AdjustStockModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isProduct(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("products.adjustStock.title")}
      description={t("products.adjustStock.description", {
        name: row.name,
        quantity: row.quantityOnHand,
      })}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("products.adjustStock.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="adjust-stock-form" disabled={isPending}>
            {isPending
              ? t("products.adjustStock.submitting")
              : t("products.adjustStock.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="adjust-stock-form"
        schema={adjustProductStockSchema}
        defaultValues={{
          quantity: 0,
          notes: null,
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TAdjustProductStockData & {
            id: string;
          });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.quantity}
            {fields.notes}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}

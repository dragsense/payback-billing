import {
  cancelStockCountSchema,
  type TCancelStockCountData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isStockCount } from "./stock-count-form-modal";

/** Asks why — the reason stays on the abandoned count. */
export function CancelStockCountModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isStockCount(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("stockCounts.cancel.title", { number: row.documentNo })}
      description={t("stockCounts.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("stockCounts.cancel.failed")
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
            form="cancel-stock-count-form"
            disabled={isPending}
          >
            {isPending
              ? t("stockCounts.cancel.submitting")
              : t("stockCounts.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-stock-count-form"
        schema={cancelStockCountSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("stockCounts.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelStockCountData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

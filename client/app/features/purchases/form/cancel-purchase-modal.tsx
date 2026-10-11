import {
  cancelPurchaseSchema,
  type TCancelPurchaseData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isPurchase } from "./purchase-form-modal";

/** Asks why — the reason goes on the reversing entries. */
export function CancelPurchaseModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isPurchase(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("purchases.cancel.title", { number: row.documentNo })}
      description={t("purchases.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("purchases.cancel.failed")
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
            form="cancel-purchase-form"
            disabled={isPending}
          >
            {isPending
              ? t("purchases.cancel.submitting")
              : t("purchases.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-purchase-form"
        schema={cancelPurchaseSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("purchases.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelPurchaseData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

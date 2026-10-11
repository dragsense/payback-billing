import {
  cancelLandedCostSchema,
  type TCancelLandedCostData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isLandedCost } from "./landed-cost-form-modal";

/** Asks why — the reason goes on the reversing ledger entries. */
export function CancelLandedCostModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isLandedCost(payload) ? payload : null;

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("landedCosts.cancel.title", { number: row.documentNo })}
      description={t("landedCosts.cancel.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("landedCosts.cancel.failed")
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
            form="cancel-landed-cost-form"
            disabled={isPending}
          >
            {isPending
              ? t("landedCosts.cancel.submitting")
              : t("landedCosts.cancel.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="cancel-landed-cost-form"
        schema={cancelLandedCostSchema}
        defaultValues={{ reason: "" }}
        fieldConfig={{
          reason: { label: t("landedCosts.cancel.reason") },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values } as TCancelLandedCostData & {
            id: string;
          });
          close();
        }}
      />
    </Modal>
  );
}

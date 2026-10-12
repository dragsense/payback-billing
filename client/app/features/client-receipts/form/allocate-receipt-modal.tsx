import { useEffect, useState } from "react";
import type { TAllocateClientReceiptData } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isClientReceipt } from "./client-receipt-form-modal";
import {
  ReceiptAllocationsInput,
  allocatedTotal,
  toAllocationsPayload,
  type AllocationDrafts,
} from "./receipt-allocations-input";

/**
 * Sets a posted receipt's advance against invoices raised since — opened with
 * the receipt. Only the advance is on the table here; what the receipt
 * already settled stays as it is.
 */
export function AllocateReceiptModal({
  store,
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isClientReceipt(payload) ? payload : null;
  const [drafts, setDrafts] = useState<AllocationDrafts>({});

  useEffect(() => {
    if (isOpen) setDrafts({});
  }, [isOpen, row?.id]);

  if (!isOpen || !row) return null;

  const allocations = toAllocationsPayload(drafts);
  const overAllocated = allocatedTotal(drafts) > row.unallocatedAmount + 0.005;

  return (
    <Modal
      open={isOpen}
      title={t("clientReceipts.allocate.title", { number: row.documentNo })}
      description={t("clientReceipts.allocate.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clientReceipts.allocate.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={isPending || allocations.length === 0 || overAllocated}
            onClick={async () => {
              await submit({
                id: row.id,
                allocations,
              } as TAllocateClientReceiptData & { id: string });
              close();
            }}
          >
            {isPending
              ? t("clientReceipts.allocate.submitting")
              : t("clientReceipts.allocate.submit")}
          </Button>
        </>
      }
    >
      <ReceiptAllocationsInput
        store={store}
        companyId={row.companyId}
        currency={row.currency}
        available={row.unallocatedAmount}
        drafts={drafts}
        onChange={setDrafts}
        onClientChange={() => setDrafts({})}
      />
    </Modal>
  );
}

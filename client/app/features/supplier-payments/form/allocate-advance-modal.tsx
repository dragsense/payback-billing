import { useEffect, useState } from "react";
import type { TAllocateSupplierPaymentData } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { useI18n } from "~/hooks";
import { allocatedTotal, type TAllocationDrafts } from "~/lib/allocation-drafts";
import type { MutationOpComponentProps } from "~/ops";
import {
  PaymentAllocationsInput,
  toAllocationsPayload,
} from "./payment-allocations-input";
import { isSupplierPayment } from "./supplier-payment-form-modal";

/**
 * Sets a posted payment's advance against invoices that have arrived since —
 * opened with the payment. Only the advance is on the table here; what the
 * payment already settled stays as it is.
 */
export function AllocateAdvanceModal({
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
  const row = isSupplierPayment(payload) ? payload : null;
  const [drafts, setDrafts] = useState<TAllocationDrafts>({});

  useEffect(() => {
    if (isOpen) setDrafts({});
  }, [isOpen, row?.id]);

  if (!isOpen || !row) return null;

  const allocations = toAllocationsPayload(drafts);
  const overAllocated = allocatedTotal(drafts) > row.unallocatedAmount + 0.005;

  return (
    <Modal
      open={isOpen}
      title={t("supplierPayments.allocate.title", { number: row.documentNo })}
      description={t("supplierPayments.allocate.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("supplierPayments.allocate.failed")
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
              } as TAllocateSupplierPaymentData & { id: string });
              close();
            }}
          >
            {isPending
              ? t("supplierPayments.allocate.submitting")
              : t("supplierPayments.allocate.submit")}
          </Button>
        </>
      }
    >
      <PaymentAllocationsInput
        store={store}
        supplierId={row.supplierId}
        currency={row.currency}
        available={row.unallocatedAmount}
        drafts={drafts}
        onChange={setDrafts}
        onSupplierChange={() => setDrafts({})}
      />
    </Modal>
  );
}

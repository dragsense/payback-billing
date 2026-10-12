import { ReasonModal } from "~/features/sales-documents/form/reason-modal";
import type { MutationOpComponentProps } from "~/ops";

const COPY = {
  title: "clientReceipts.cancel.title",
  description: "clientReceipts.cancel.description",
  submit: "clientReceipts.cancel.submit",
  submitting: "clientReceipts.cancel.submitting",
  failed: "clientReceipts.cancel.failed",
} as const;

/** Asks why — the reason stays on the cancelled receipt. */
export function CancelClientReceiptModal(props: MutationOpComponentProps) {
  return (
    <ReasonModal {...props} copy={COPY} formId="cancel-client-receipt-form" />
  );
}

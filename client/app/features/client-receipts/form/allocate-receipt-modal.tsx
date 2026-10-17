import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import type { TAllocateClientReceiptData } from "@payback-billing/contracts";
import { FileUpload } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { useI18n } from "~/hooks";
import { allocatedTotal, type TAllocationDrafts } from "~/lib/allocation-drafts";
import { useMaybeOp, type MutationOpComponentProps } from "~/ops";

/** The most files one allocation adds; the server caps the receipt at 10 in all. */
const MAX_DOCUMENTS = 10;
type UploadedDoc = { id: string; url: string; originalName?: string };
import { isClientReceipt } from "./client-receipt-form-modal";
import {
  ReceiptAllocationsInput,
  toAllocationsPayload,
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
  const upload = useMaybeOp(store, "uploadFile");
  const [drafts, setDrafts] = useState<TAllocationDrafts>({});
  // Proof for this allocation, added to what the receipt already holds.
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDrafts({});
    setDocuments([]);
    setUploadError(null);
  }, [isOpen, row?.id]);

  const onFile = async (file: File | null) => {
    if (!file || upload?.kind !== "mutation") return;
    setUploadError(null);
    try {
      const result = (await upload.run({
        file,
        folder: "client-receipt-documents",
      })) as UploadedDoc | null;
      if (result) setDocuments((previous) => [...previous, result]);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : t("clientReceipts.fields.uploadFailed"),
      );
    }
  };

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
          : uploadError
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={
              isPending ||
              allocations.length === 0 ||
              overAllocated ||
              (upload?.kind === "mutation" && upload.isPending)
            }
            onClick={async () => {
              await submit({
                id: row.id,
                allocations,
                documentIds: documents.map(({ id }) => id),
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

      {upload?.kind === "mutation" && upload.allowed ? (
        <div className="mt-4 grid gap-2 text-sm">
          <span className="font-medium">
            {t("clientReceipts.fields.paymentProof")} ({documents.length}/
            {MAX_DOCUMENTS})
          </span>
          <p className="text-xs text-muted-foreground">
            {t("clientReceipts.allocate.proofHint")}
          </p>
          {documents.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {documents.map((document) => (
                <div
                  key={document.id}
                  className="flex items-center gap-2 rounded-md border px-3 py-2 text-xs"
                >
                  <a
                    href={document.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {document.originalName ?? document.id}
                  </a>
                  <button
                    type="button"
                    aria-label={t("clientReceipts.fields.removePaymentProof")}
                    onClick={() =>
                      setDocuments((previous) =>
                        previous.filter((item) => item.id !== document.id),
                      )
                    }
                  >
                    <XIcon className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          {documents.length < MAX_DOCUMENTS ? (
            <FileUpload
              value={null}
              acceptedTypes={[
                "image/png",
                "image/jpeg",
                "image/webp",
                "application/pdf",
              ]}
              maxSizeInMB={5}
              disabled={upload.isPending}
              onChange={(file) => void onFile(file)}
            />
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}

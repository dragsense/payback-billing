import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import type { IBilling } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { FileUpload } from "~/components/form-ui";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

const MAX_DOCUMENTS = 10;
type UploadedDoc = { id: string; url: string; originalName?: string };

type BillingDocumentsPayload = Partial<IBilling> & { id: string };

export function EditBillingDocumentsModal({
  store,
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const upload = useOp(store, "uploadFile");
  const row = payload as BillingDocumentsPayload | undefined;
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const formId = "edit-billing-documents-form";

  useEffect(() => {
    if (!isOpen) return;
    setDocuments(
      (row?.documents ?? []).map((document) => ({
        id: document.id,
        url: document.url,
        originalName: document.originalName,
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, row?.id]);

  if (!isOpen || !row?.id) return null;
  if (upload.kind !== "mutation") return null;

  const onFile = async (file: File | null) => {
    if (!file) return;
    const result = (await upload.run({
      file,
      folder: "billing-documents",
    })) as UploadedDoc | null;
    if (result) setDocuments((previous) => [...previous, result]);
  };

  return (
    <Modal
      open={isOpen}
      title={t("billings.documents.title")}
      description={row.title ?? t("billings.documents.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.documents.failed")
          : upload.isError
            ? (upload.error?.message ?? t("billings.documents.uploadFailed"))
            : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={isPending || upload.isPending}
          >
            {isPending
              ? t("billings.documents.saving")
              : t("billings.documents.save")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit({
            id: row.id,
            documentIds: documents.map((document) => document.id),
          });
        }}
      >
        <div className="grid gap-2 text-sm">
          <span className="font-medium">
            {t("billings.documents.attachments")} (
            {documents.length}/{MAX_DOCUMENTS})
          </span>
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
                    aria-label={t("common.actions.delete")}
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
                "application/pdf",
                "image/png",
                "image/jpeg",
                "image/webp",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              ]}
              maxSizeInMB={10}
              disabled={upload.isPending}
              onChange={(file) => void onFile(file).catch(() => {})}
            />
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

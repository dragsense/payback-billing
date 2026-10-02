import { useState } from "react";
import { XIcon } from "lucide-react";
import {
  EPaymentMethod,
  payBillingSchema,
  type IBilling,
} from "@payback-billing/contracts";
import { celebrate } from "~/components/layout-ui/celebration";
import { notify } from "~/components/layout-ui/toast";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { FileUpload, SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

/** Opened from either the billings list (row) or the detail page (full row). */
type PayPayload = Partial<IBilling> & { id: string };
type UploadedDoc = { id: string; url: string };

const MAX_DOCUMENTS = 10;

export function PayBillingModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const upload = useOp(store, "uploadFile");
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const row = (payload ?? {}) as PayPayload;

  if (!isOpen || !row.id || upload.kind !== "mutation") return null;

  const remaining = Math.max(
    0,
    Number(row.amount ?? 0) - Number(row.paidAmount ?? 0),
  );
  const existing = row.documents?.length ?? 0;
  const canAdd = existing + documents.length < MAX_DOCUMENTS;

  const onClose = () => {
    setDocuments([]);
    close();
  };

  const onFile = async (file: File | null) => {
    if (!file) return;
    const result = (await upload.run({ file, folder: "billing-documents" })) as UploadedDoc;
    setDocuments((prev) => [...prev, result]);
  };

  return (
    <Modal
      open={isOpen}
      title={t("billings.pay.title")}
      description={row.title ?? t("billings.pay.description")}
      onClose={onClose}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.pay.failed")
          : upload.isError
            ? (upload.error?.message ?? t("billings.pay.uploadFailed"))
            : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="pay-billing-form"
            disabled={isPending || upload.isPending}
          >
            {isPending ? t("billings.pay.submitting") : t("billings.pay.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.id}
        id="pay-billing-form"
        schema={payBillingSchema}
        defaultValues={{
          paidAmount: remaining,
          method: EPaymentMethod.CASH,
          note: "",
          documentIds: [],
        }}
        fieldConfig={{
          method: {
            type: "select",
            label: t("billings.pay.method"),
            options: Object.values(EPaymentMethod).map((value) => ({
              value,
              label: t(`billings.paymentMethods.${value}`),
            })),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, ...values, documentIds: documents.map((d) => d.id) });
          // Same rule as the server: paid in full flips the billing to PAID.
          const total = Number(row.amount ?? 0);
          if (total > 0 && Number(values.paidAmount ?? 0) >= total) {
            celebrate({
              title: t("billings.celebrate.title"),
              description: row.title
                ? t("billings.celebrate.description", { title: row.title })
                : undefined,
            });
          } else {
            notify.success(t("common.toast.paid"));
          }
          onClose();
        }}
      >
        {({ fields }) => (
          <>
            {fields.paidAmount}
            {fields.method}
            {fields.note}
            <div className="grid gap-2 text-sm">
              <span className="font-medium">
                {t("billings.pay.documents")} ({existing + documents.length}/{MAX_DOCUMENTS})
              </span>
              {documents.length ? (
                <div className="flex flex-wrap gap-2">
                  {documents.map((doc) => (
                    <div key={doc.id} className="relative size-20 overflow-hidden rounded-md border">
                      <img src={doc.url} alt="" className="size-full object-cover" />
                      <button
                        type="button"
                        className="absolute end-1 top-1 rounded-full bg-background/80 p-0.5"
                        aria-label={t("billings.pay.removeDocument")}
                        onClick={() =>
                          setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
                        }
                      >
                        <XIcon className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              {canAdd ? (
                <FileUpload
                  value={null}
                  acceptedTypes={["image/png", "image/jpeg", "image/webp", "application/pdf"]}
                  maxSizeInMB={5}
                  disabled={upload.isPending}
                  onChange={(file) => void onFile(file).catch(() => {})}
                />
              ) : null}
            </div>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}

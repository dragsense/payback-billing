import { useState } from "react";
import type { IBillingImportResult } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { FieldShell } from "~/lib/form";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { billingDownloadUrls } from "../api";

/**
 * `POST /billings/import/excel` — multipart upload, so this stays a
 * hand-built form rather than `SchemaForm` (`billingImportSchema` has no
 * `field()` UI metadata and doesn't carry the `file` part at all — that's a
 * plain `Express.Multer.File` on the controller side).
 */
export function ImportBillingsModal({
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
  // Opened from a company page: every row is pinned to that company.
  const pinned = (payload ?? {}) as {
    companyId?: string;
    companyName?: string | null;
  };
  const [file, setFile] = useState<File | null>(null);
  const [createClient, setCreateClient] = useState(false);
  const [sendToTaxAuthority, setSendToTaxAuthority] = useState(false);
  const [result, setResult] = useState<IBillingImportResult | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setFile(null);
    setCreateClient(false);
    setResult(null);
    close();
  };

  return (
    <Modal
      open={isOpen}
      title={t("billings.import.title")}
      description={t("billings.import.description")}
      onClose={handleClose}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.import.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose}>
            {t("common.actions.close")}
          </Button>
          <Button
            type="button"
            disabled={!file || isPending}
            onClick={() =>
              void submit({
                file,
                companyId: pinned.companyId,
                // A pinned company never creates new clients.
                createClient: pinned.companyId ? false : createClient,
                sendToTaxAuthority,
              })
                .then((res) => setResult(res as IBillingImportResult))
                .catch(() => {})
            }
          >
            {isPending ? t("billings.import.submitting") : t("billings.import.submit")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <a
          href={billingDownloadUrls.importTemplate()}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-primary underline underline-offset-4"
        >
          {t("billings.actions.importTemplate")}
        </a>

        <FieldShell name="import-file" label={t("billings.import.file")}>
          <input
            id="import-file"
            type="file"
            accept=".xlsx,.xlsm,.xls"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium"
          />
        </FieldShell>


        {pinned.companyId ? (
          <FieldShell name="import-company" label={t("billings.import.company")}>
            <input
              id="import-company"
              value={pinned.companyName || pinned.companyId}
              disabled
              readOnly
              className="flex h-9 w-full rounded-md border border-input bg-muted/40 px-3 py-1 text-sm opacity-80"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {t("billings.import.companyHint")}
            </p>
          </FieldShell>
        ) : (
          <label className="group/field flex items-center gap-2 text-sm">
            <Checkbox
              checked={createClient}
              onCheckedChange={(checked) => setCreateClient(checked === true)}
            />
            {t("billings.import.createClient")}
          </label>
        )}

        {/* Each row is filed with its own buyer's authority; rows whose buyer
            has none set are imported and simply left unfiled. */}
        <label className="group/field flex items-start gap-2 text-sm">
          <Checkbox
            className="mt-0.5"
            checked={sendToTaxAuthority}
            onCheckedChange={(checked) =>
              setSendToTaxAuthority(checked === true)
            }
          />
          <span>
            {t("billings.create.sendToTaxAuthority")}
            <span className="block text-xs text-muted-foreground">
              {t("billings.create.sendToTaxAuthorityHint")}
            </span>
          </span>
        </label>

        {result ? (
          <div className="rounded-lg border border-border/70 bg-muted/20 p-3 text-sm">
            <p>
              {t("billings.import.result", {
                success: result.success,
                failed: result.failed,
              })}
            </p>
            {result.notFoundNtns.length > 0 ? (
              <p className="mt-1 text-muted-foreground">
                {t("billings.import.unmatched")}: {result.notFoundNtns.join(", ")}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

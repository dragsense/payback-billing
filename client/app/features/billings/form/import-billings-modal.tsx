import { useState } from "react";
import type {
  EIntegrationType,
  IBillingImportResult,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { FieldShell } from "~/lib/form";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { billingDownloadUrls } from "../api";

/** Matches the sheet against the client's default profile. */
const DEFAULT_PROFILE = "DEFAULT";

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
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [createClient, setCreateClient] = useState(false);
  const [integrationType, setIntegrationType] =
    useState<string>(DEFAULT_PROFILE);
  const [result, setResult] = useState<IBillingImportResult | null>(null);

  // A client's FBR and PRA registrations can carry different NTNs, so the
  // sheet has to say which company profile its NTNs are matched against.
  const options = useOp(store, "listClientCompanyProfileOptions");
  const integrationTypes =
    options.kind === "query" && Array.isArray(options.data)
      ? (options.data as EIntegrationType[])
      : [];

  if (!isOpen) return null;

  const handleClose = () => {
    setFile(null);
    setCreateClient(false);
    setIntegrationType(DEFAULT_PROFILE);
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
                createClient,
                integrationType:
                  integrationType === DEFAULT_PROFILE
                    ? undefined
                    : integrationType,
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

        {integrationTypes.length > 0 ? (
          <FieldShell
            name="import-integration"
            label={t("billings.import.integration")}
          >
            <Select
              value={integrationType}
              onValueChange={setIntegrationType}
            >
              <SelectTrigger id="import-integration" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={DEFAULT_PROFILE}>
                  {t("billings.import.integrationDefault")}
                </SelectItem>
                {integrationTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldShell>
        ) : null}

        <label className="group/field flex items-center gap-2 text-sm">
          <Checkbox
            checked={createClient}
            onCheckedChange={(checked) => setCreateClient(checked === true)}
          />
          {t("billings.import.createClient")}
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

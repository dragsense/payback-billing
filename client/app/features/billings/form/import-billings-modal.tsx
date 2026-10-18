import { useState } from "react";
import {
  DATA_IMPORT_MAX_FILE_SIZE,
  EDataImportType,
  TAX_IMPORT_EXTENSIONS,
  type EIntegrationType,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  RecentImports,
  acceptOf,
  importFileError,
} from "~/features/data-imports";
import { FieldShell } from "~/lib/form";
import { useI18n } from "~/hooks";
import { useCurrencyFormat } from "~/features/settings";
import type { MutationOpComponentProps } from "~/ops";
import { billingDownloadUrls } from "../api";
import { FilingChoice, useEnabledIntegrations } from "./filing-choice";
import {
  TaxFilingRatesInput,
  authoritiesNeedingRate,
  toTaxFilingRates,
  type TaxFilingRateDrafts,
} from "./tax-filing-rates";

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
  // Size and kind, checked here before the upload and again on the server.
  const [fileError, setFileError] = useState<string | null>(null);
  const [createClient, setCreateClient] = useState(false);
  // Which tax authorities every imported row is filed with — none files nothing.
  const [integrationTypes, setIntegrationTypes] =
    useState<EIntegrationType[]>([]);
  const integrations = useEnabledIntegrations(isOpen);
  const [queued, setQueued] = useState(false);
  // Every row is billed in the default currency, so that is what converts.
  const { currency: defaultCurrency } = useCurrencyFormat();
  const [rateDrafts, setRateDrafts] = useState<TaxFilingRateDrafts>({});
  const rateAuthorities = authoritiesNeedingRate(
    integrations.options,
    integrationTypes,
    defaultCurrency,
  );
  const taxFilingRates = toTaxFilingRates(rateAuthorities, rateDrafts);

  if (!isOpen) return null;

  const handleClose = () => {
    setFile(null);
    setFileError(null);
    setCreateClient(false);
    setIntegrationTypes([]);
    setRateDrafts({});
    setQueued(false);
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
            disabled={
              !file || Boolean(fileError) || isPending || !taxFilingRates
            }
            onClick={() =>
              void submit({
                file,
                companyId: pinned.companyId,
                // A pinned company never creates new clients.
                createClient: pinned.companyId ? false : createClient,
                integrationTypes,
                taxFilingRates: taxFilingRates ?? [],
              })
                .then(() => setQueued(true))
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
            accept={acceptOf(TAX_IMPORT_EXTENSIONS)}
            aria-invalid={Boolean(fileError)}
            aria-describedby="import-file-hint"
            onChange={(e) => {
              const next = e.target.files?.[0] ?? null;
              setFile(next);
              setFileError(
                next ? importFileError(next, t, TAX_IMPORT_EXTENSIONS) : null,
              );
            }}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-medium"
          />
          <p
            id="import-file-hint"
            className={
              fileError
                ? "mt-1 text-xs text-destructive"
                : "mt-1 text-xs text-muted-foreground"
            }
            role={fileError ? "alert" : undefined}
          >
            {fileError ??
              t("dataImports.upload.hint", {
                types: acceptOf(TAX_IMPORT_EXTENSIONS).replace(/,/g, ", "),
                size: DATA_IMPORT_MAX_FILE_SIZE / (1024 * 1024),
              })}
          </p>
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

        {/* One choice for the whole file: every imported row goes to each. */}
        <FilingChoice
          options={integrations.options}
          loading={integrations.loading}
          value={integrationTypes}
          onChange={setIntegrationTypes}
          noneHint={t("billings.import.filingNoneHint")}
        />

        <p className="text-xs text-muted-foreground">
          {t("billings.import.currencyNote", { currency: defaultCurrency })}
        </p>

        {rateAuthorities.length ? (
          <div className="grid gap-2 rounded-lg border border-border/70 p-3">
            <TaxFilingRatesInput
              authorities={rateAuthorities}
              billingCurrency={defaultCurrency}
              value={rateDrafts}
              onChange={setRateDrafts}
              disabled={isPending}
            />
            <p className="text-xs text-muted-foreground">
              {t("billings.taxRates.importNote")}
            </p>
          </div>
        ) : null}

        {/* The import runs in the background — its outcome arrives as a
            notification, not in this response. */}
        {queued ? (
          <div className="rounded-lg border border-border/70 bg-muted/20 p-3 text-sm">
            <p>{t("billings.import.queued")}</p>
          </div>
        ) : null}

        {/* Tax imports are recorded with the mapped ones — the last few,
            with their progress and the rows that failed. */}
        <RecentImports
          key={queued ? "after" : "before"}
          type={EDataImportType.BILLING_TAX}
          enabled={isOpen}
        />
      </div>
    </Modal>
  );
}
